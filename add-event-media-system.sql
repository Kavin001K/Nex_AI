-- =====================================================
-- MISSING EVENT SYSTEM COMPONENTS ONLY
-- Run this if you already have basic events table
-- This adds only the media/gallery functionality
-- =====================================================

-- =====================================================
-- 1. ENSURE STORAGE BUCKET EXISTS
-- =====================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'event-images',
    'event-images',
    true,
    52428800,
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 52428800;

-- Storage policies
DO $$
BEGIN
    DROP POLICY IF EXISTS "Anyone can view event images" ON storage.objects;
    CREATE POLICY "Anyone can view event images"
        ON storage.objects FOR SELECT TO public
        USING (bucket_id = 'event-images');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    DROP POLICY IF EXISTS "Authenticated users can upload event images" ON storage.objects;
    CREATE POLICY "Authenticated users can upload event images"
        ON storage.objects FOR INSERT TO authenticated
        WITH CHECK (bucket_id = 'event-images');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- =====================================================
-- 2. EVENT_MEDIA TABLE (if not exists)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    media_type TEXT DEFAULT 'gallery' CHECK (media_type IN ('poster', 'gallery', 'previous_photo', 'video', 'highlight')),
    thumbnail_url TEXT,
    title TEXT,
    description TEXT,
    duration_seconds INTEGER,
    is_featured BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    uploaded_by UUID REFERENCES public.profiles(id),
    file_size_bytes BIGINT,
    original_filename TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes safely
DO $$ BEGIN
    CREATE INDEX IF NOT EXISTS idx_event_media_event ON public.event_media(event_id);
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    CREATE INDEX IF NOT EXISTS idx_event_media_type ON public.event_media(media_type);
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Enable RLS
ALTER TABLE public.event_media ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Anyone can view event media" ON public.event_media;
CREATE POLICY "Anyone can view event media"
    ON public.event_media FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Auth users can insert media" ON public.event_media;
CREATE POLICY "Auth users can insert media"
    ON public.event_media FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Staff can manage media" ON public.event_media;
CREATE POLICY "Staff can manage media"
    ON public.event_media FOR ALL TO authenticated
    USING (
        uploaded_by = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.event_roles er
            WHERE er.event_id = event_media.event_id
            AND er.user_id = auth.uid()
            AND er.role IN ('chairman', 'coordinator', 'organizer')
        )
    );

GRANT ALL ON public.event_media TO authenticated;
GRANT SELECT ON public.event_media TO anon;

-- =====================================================
-- 3. ADD_EVENT_MEDIA FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION public.add_event_media(
    p_event_id UUID,
    p_media_url TEXT,
    p_media_type TEXT DEFAULT 'gallery',
    p_title TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_thumbnail_url TEXT DEFAULT NULL,
    p_duration_seconds INTEGER DEFAULT NULL,
    p_is_featured BOOLEAN DEFAULT false
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_media_id UUID;
    v_display_order INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_display_order
    FROM public.event_media
    WHERE event_id = p_event_id AND media_type = p_media_type;
    
    INSERT INTO public.event_media (
        event_id, media_url, media_type, title, description,
        thumbnail_url, duration_seconds, is_featured, display_order, uploaded_by
    ) VALUES (
        p_event_id, p_media_url, p_media_type, p_title, p_description,
        p_thumbnail_url, p_duration_seconds, p_is_featured, v_display_order, v_user_id
    )
    RETURNING id INTO v_media_id;
    
    RETURN json_build_object('success', true, 'media_id', v_media_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.add_event_media(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN) TO authenticated;

-- =====================================================
-- 4. GET_EVENT_DETAILS FUNCTION (with media)
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_event_details(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_result JSON;
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    SELECT json_build_object(
        'event', (SELECT row_to_json(e.*) FROM public.events e WHERE e.id = p_event_id),
        'organizer', (
            SELECT json_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'headline', p.headline)
            FROM public.events e JOIN public.profiles p ON e.organizer_id = p.id WHERE e.id = p_event_id
        ),
        'my_role', (SELECT er.role FROM public.event_roles er WHERE er.event_id = p_event_id AND er.user_id = v_user_id LIMIT 1),
        'is_registered', EXISTS(SELECT 1 FROM public.event_applications ea WHERE ea.event_id = p_event_id AND ea.user_id = v_user_id AND ea.status = 'approved'),
        'my_application', (
            SELECT json_build_object('id', ea.id, 'status', ea.status, 'entry_pass', ea.entry_pass, 'scanned_at', ea.scanned_at)
            FROM public.event_applications ea WHERE ea.event_id = p_event_id AND ea.user_id = v_user_id LIMIT 1
        ),
        'stats', (
            SELECT json_build_object(
                'total_registered', COUNT(*) FILTER (WHERE status = 'approved'),
                'total_pending', COUNT(*) FILTER (WHERE status = 'pending'),
                'spots_left', GREATEST(0, COALESCE((SELECT max_attendees FROM public.events WHERE id = p_event_id), 0) - COUNT(*) FILTER (WHERE status = 'approved'))
            )
            FROM public.event_applications WHERE event_id = p_event_id
        ),
        'media', (
            SELECT json_build_object(
                'poster', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title)) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'poster'), '[]'::json),
                'gallery', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title, 'is_featured', is_featured) ORDER BY is_featured DESC) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'gallery'), '[]'::json),
                'videos', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title, 'thumbnail', thumbnail_url)) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'video'), '[]'::json),
                'previous_photos', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title)) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'previous_photo'), '[]'::json)
            )
        ),
        'staff', COALESCE((
            SELECT json_agg(json_build_object('user_id', er.user_id, 'role', er.role, 'name', p.full_name, 'avatar', p.avatar_url))
            FROM public.event_roles er JOIN public.profiles p ON er.user_id = p.id WHERE er.event_id = p_event_id
        ), '[]'::json)
    ) INTO v_result;
    
    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_details(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_details(UUID) TO anon;

-- =====================================================
-- 5. REGISTER_FOR_EVENT FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION public.register_for_event(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing RECORD;
    v_application RECORD;
    v_entry_pass TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    SELECT * INTO v_existing FROM public.event_applications WHERE event_id = p_event_id AND user_id = v_user_id;
    IF v_existing IS NOT NULL THEN
        RETURN json_build_object('success', false, 'error', 'Already registered', 'application', row_to_json(v_existing));
    END IF;
    
    IF v_event.max_attendees IS NOT NULL THEN
        IF (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id AND status = 'approved') >= v_event.max_attendees THEN
            RETURN json_build_object('success', false, 'error', 'Event is full');
        END IF;
    END IF;
    
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::text || p_event_id::text || NOW()::text) FROM 1 FOR 8));
    
    INSERT INTO public.event_applications (event_id, user_id, status, entry_pass, applied_at)
    VALUES (p_event_id, v_user_id, CASE WHEN v_event.is_public THEN 'approved' ELSE 'pending' END, v_entry_pass, NOW())
    RETURNING * INTO v_application;
    
    UPDATE public.events SET current_attendees = COALESCE(current_attendees, 0) + 1 WHERE id = p_event_id;
    
    -- Notification (with try-catch for constraint issues)
    BEGIN
        INSERT INTO public.notifications (user_id, title, message, type)
        VALUES (v_user_id, 'Registration Successful! 🎉', 'You are now registered for ' || v_event.title, 'event_registration');
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    
    RETURN json_build_object('success', true, 'application', row_to_json(v_application), 'entry_pass', v_entry_pass);
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_for_event(UUID) TO authenticated;

-- =====================================================
-- 6. ENSURE EVENTS TABLE HAS ALL COLUMNS
-- =====================================================

DO $$
BEGIN
    -- Add cover_image_url if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'cover_image_url') THEN
        ALTER TABLE public.events ADD COLUMN cover_image_url TEXT;
    END IF;
    
    -- Add current_attendees if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'current_attendees') THEN
        ALTER TABLE public.events ADD COLUMN current_attendees INTEGER DEFAULT 0;
    END IF;
END $$;

-- =====================================================
-- DONE!
-- =====================================================

SELECT 'Event Media System Ready!' as status,
       (SELECT COUNT(*) FROM public.event_media) as existing_media_count;
