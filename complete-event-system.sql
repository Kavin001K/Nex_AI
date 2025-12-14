-- =====================================================
-- COMPLETE EVENT MANAGEMENT SYSTEM
-- Run this in Supabase SQL Editor
-- This includes all tables, functions, policies, and storage
-- =====================================================

-- =====================================================
-- PART 1: EVENT MEDIA STORAGE BUCKET
-- =====================================================

-- Create event-images bucket if not exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'event-images',
    'event-images',
    true,
    52428800, -- 50MB limit
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 52428800,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime'];

-- Storage policies for event-images
DROP POLICY IF EXISTS "Anyone can view event images" ON storage.objects;
CREATE POLICY "Anyone can view event images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'event-images');

DROP POLICY IF EXISTS "Authenticated users can upload event images" ON storage.objects;
CREATE POLICY "Authenticated users can upload event images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'event-images');

DROP POLICY IF EXISTS "Users can update their event images" ON storage.objects;
CREATE POLICY "Users can update their event images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'event-images');

DROP POLICY IF EXISTS "Users can delete their event images" ON storage.objects;
CREATE POLICY "Users can delete their event images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'event-images');

-- =====================================================
-- PART 2: EVENT MEDIA TABLE
-- =====================================================

-- Create event_media table for storing all event images and videos
CREATE TABLE IF NOT EXISTS public.event_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    
    -- Media details
    media_url TEXT NOT NULL,
    media_type TEXT DEFAULT 'gallery' CHECK (media_type IN ('poster', 'gallery', 'previous_photo', 'video', 'highlight')),
    thumbnail_url TEXT,
    
    -- Metadata
    title TEXT,
    description TEXT,
    duration_seconds INTEGER, -- For videos
    is_featured BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    
    -- Upload info
    uploaded_by UUID REFERENCES public.profiles(id),
    file_size_bytes BIGINT,
    original_filename TEXT,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
DROP INDEX IF EXISTS idx_event_media_event;
CREATE INDEX idx_event_media_event ON public.event_media(event_id);

DROP INDEX IF EXISTS idx_event_media_type;
CREATE INDEX idx_event_media_type ON public.event_media(media_type);

DROP INDEX IF EXISTS idx_event_media_featured;
CREATE INDEX idx_event_media_featured ON public.event_media(is_featured) WHERE is_featured = true;

-- Enable RLS
ALTER TABLE public.event_media ENABLE ROW LEVEL SECURITY;

-- Policies for event_media
DROP POLICY IF EXISTS "Anyone can view event media" ON public.event_media;
CREATE POLICY "Anyone can view event media"
    ON public.event_media FOR SELECT
    TO public
    USING (true);

DROP POLICY IF EXISTS "Staff can manage event media" ON public.event_media;
CREATE POLICY "Staff can manage event media"
    ON public.event_media FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.event_roles er
            WHERE er.event_id = event_media.event_id
            AND er.user_id = auth.uid()
            AND er.role IN ('chairman', 'coordinator', 'organizer')
        )
        OR uploaded_by = auth.uid()
    );

DROP POLICY IF EXISTS "Auth users can insert media" ON public.event_media;
CREATE POLICY "Auth users can insert media"
    ON public.event_media FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Grant permissions
GRANT ALL ON public.event_media TO authenticated;
GRANT SELECT ON public.event_media TO anon;

-- =====================================================
-- PART 3: EVENT HIGHLIGHTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_highlights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    
    title TEXT NOT NULL,
    description TEXT,
    highlight_time TIMESTAMP WITH TIME ZONE,
    media_url TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

DROP INDEX IF EXISTS idx_event_highlights_event;
CREATE INDEX idx_event_highlights_event ON public.event_highlights(event_id);

ALTER TABLE public.event_highlights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view highlights" ON public.event_highlights;
CREATE POLICY "Anyone can view highlights"
    ON public.event_highlights FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Staff can manage highlights" ON public.event_highlights;
CREATE POLICY "Staff can manage highlights"
    ON public.event_highlights FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.event_roles er
            WHERE er.event_id = event_highlights.event_id
            AND er.user_id = auth.uid()
            AND er.role IN ('chairman', 'coordinator', 'organizer')
        )
    );

GRANT ALL ON public.event_highlights TO authenticated;
GRANT SELECT ON public.event_highlights TO anon;

-- =====================================================
-- PART 4: EVENT EDITIONS TABLE (For recurring events)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_editions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parent_event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    edition_number INTEGER NOT NULL,
    edition_name TEXT,
    year INTEGER,
    
    -- Stats from past edition
    total_attendees INTEGER DEFAULT 0,
    highlights_count INTEGER DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

DROP INDEX IF EXISTS idx_event_editions_parent;
CREATE INDEX idx_event_editions_parent ON public.event_editions(parent_event_id);

ALTER TABLE public.event_editions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view editions" ON public.event_editions;
CREATE POLICY "Anyone can view editions"
    ON public.event_editions FOR SELECT TO public USING (true);

GRANT SELECT ON public.event_editions TO authenticated;
GRANT SELECT ON public.event_editions TO anon;

-- =====================================================
-- PART 5: OPTIMIZED FUNCTIONS
-- =====================================================

-- Function to get event details with all media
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
        'event', (
            SELECT row_to_json(e.*)
            FROM public.events e
            WHERE e.id = p_event_id
        ),
        'organizer', (
            SELECT json_build_object(
                'id', p.id,
                'full_name', p.full_name,
                'avatar_url', p.avatar_url,
                'headline', p.headline
            )
            FROM public.events e
            JOIN public.profiles p ON e.organizer_id = p.id
            WHERE e.id = p_event_id
        ),
        'my_role', (
            SELECT er.role
            FROM public.event_roles er
            WHERE er.event_id = p_event_id AND er.user_id = v_user_id
            LIMIT 1
        ),
        'is_registered', (
            SELECT EXISTS(
                SELECT 1 FROM public.event_applications ea
                WHERE ea.event_id = p_event_id 
                AND ea.user_id = v_user_id
                AND ea.status = 'approved'
            )
        ),
        'my_application', (
            SELECT json_build_object(
                'id', ea.id,
                'status', ea.status,
                'entry_pass', ea.entry_pass,
                'scanned_at', ea.scanned_at
            )
            FROM public.event_applications ea
            WHERE ea.event_id = p_event_id AND ea.user_id = v_user_id
            LIMIT 1
        ),
        'stats', (
            SELECT json_build_object(
                'total_registered', COUNT(*) FILTER (WHERE status = 'approved'),
                'total_pending', COUNT(*) FILTER (WHERE status = 'pending'),
                'spots_left', GREATEST(0, COALESCE(
                    (SELECT max_attendees FROM public.events WHERE id = p_event_id), 0
                ) - COUNT(*) FILTER (WHERE status = 'approved'))
            )
            FROM public.event_applications
            WHERE event_id = p_event_id
        ),
        'media', (
            SELECT json_build_object(
                'poster', COALESCE((
                    SELECT json_agg(json_build_object(
                        'id', id, 'url', media_url, 'title', title
                    ) ORDER BY display_order)
                    FROM public.event_media
                    WHERE event_id = p_event_id AND media_type = 'poster'
                ), '[]'::json),
                'gallery', COALESCE((
                    SELECT json_agg(json_build_object(
                        'id', id, 'url', media_url, 'title', title, 'is_featured', is_featured
                    ) ORDER BY is_featured DESC, display_order)
                    FROM public.event_media
                    WHERE event_id = p_event_id AND media_type = 'gallery'
                ), '[]'::json),
                'videos', COALESCE((
                    SELECT json_agg(json_build_object(
                        'id', id, 'url', media_url, 'title', title, 
                        'thumbnail', thumbnail_url, 'duration', duration_seconds
                    ) ORDER BY display_order)
                    FROM public.event_media
                    WHERE event_id = p_event_id AND media_type = 'video'
                ), '[]'::json),
                'previous_photos', COALESCE((
                    SELECT json_agg(json_build_object(
                        'id', id, 'url', media_url, 'title', title
                    ) ORDER BY display_order)
                    FROM public.event_media
                    WHERE event_id = p_event_id AND media_type = 'previous_photo'
                ), '[]'::json)
            )
        ),
        'highlights', COALESCE((
            SELECT json_agg(json_build_object(
                'id', id, 'title', title, 'description', description, 
                'time', highlight_time, 'media_url', media_url
            ) ORDER BY highlight_time)
            FROM public.event_highlights
            WHERE event_id = p_event_id
        ), '[]'::json),
        'staff', COALESCE((
            SELECT json_agg(json_build_object(
                'user_id', er.user_id,
                'role', er.role,
                'name', p.full_name,
                'avatar', p.avatar_url
            ) ORDER BY 
                CASE er.role 
                    WHEN 'chairman' THEN 1 
                    WHEN 'coordinator' THEN 2 
                    WHEN 'organizer' THEN 3 
                    WHEN 'volunteer' THEN 4 
                    ELSE 5 
                END
            )
            FROM public.event_roles er
            JOIN public.profiles p ON er.user_id = p.id
            WHERE er.event_id = p_event_id
        ), '[]'::json),
        'connected_attendees', COALESCE((
            SELECT json_agg(json_build_object(
                'id', p.id,
                'name', p.full_name,
                'avatar', p.avatar_url
            ))
            FROM public.event_applications ea
            JOIN public.profiles p ON ea.user_id = p.id
            JOIN public.connections c ON c.connected_user_id = ea.user_id AND c.user_id = v_user_id
            WHERE ea.event_id = p_event_id AND ea.status = 'approved'
            LIMIT 10
        ), '[]'::json)
    ) INTO v_result;
    
    RETURN v_result;
END;
$$;

-- Function to register for event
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
    
    -- Get event details
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Check if already registered
    SELECT * INTO v_existing 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing IS NOT NULL THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'Already registered',
            'application', row_to_json(v_existing)
        );
    END IF;
    
    -- Check capacity
    IF v_event.max_attendees IS NOT NULL THEN
        IF (SELECT COUNT(*) FROM public.event_applications 
            WHERE event_id = p_event_id AND status = 'approved') >= v_event.max_attendees THEN
            RETURN json_build_object('success', false, 'error', 'Event is full');
        END IF;
    END IF;
    
    -- Generate entry pass
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::text || p_event_id::text || NOW()::text) FROM 1 FOR 8));
    
    -- Create application (auto-approve for public events)
    INSERT INTO public.event_applications (
        event_id, user_id, status, entry_pass, applied_at
    ) VALUES (
        p_event_id, v_user_id, 
        CASE WHEN v_event.is_public THEN 'approved' ELSE 'pending' END,
        v_entry_pass, NOW()
    )
    RETURNING * INTO v_application;
    
    -- Update attendee count
    UPDATE public.events 
    SET current_attendees = COALESCE(current_attendees, 0) + 1
    WHERE id = p_event_id;
    
    -- Create notification
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        'Registration Successful! 🎉',
        'You are now registered for ' || v_event.title,
        'event_registration'
    );
    
    RETURN json_build_object(
        'success', true,
        'application', row_to_json(v_application),
        'entry_pass', v_entry_pass
    );
END;
$$;

-- Function to add event media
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
    
    -- Get next display order
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_display_order
    FROM public.event_media
    WHERE event_id = p_event_id AND media_type = p_media_type;
    
    -- Insert media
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

-- Function to delete event media
CREATE OR REPLACE FUNCTION public.delete_event_media(p_media_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_media RECORD;
BEGIN
    v_user_id := auth.uid();
    
    SELECT * INTO v_media FROM public.event_media WHERE id = p_media_id;
    
    IF v_media IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Media not found');
    END IF;
    
    -- Check permission
    IF v_media.uploaded_by != v_user_id AND NOT EXISTS (
        SELECT 1 FROM public.event_roles 
        WHERE event_id = v_media.event_id 
        AND user_id = v_user_id 
        AND role IN ('chairman', 'coordinator')
    ) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    DELETE FROM public.event_media WHERE id = p_media_id;
    
    RETURN json_build_object('success', true);
END;
$$;

-- =====================================================
-- PART 6: GRANT EXECUTE PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.get_event_details(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_details(UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.register_for_event(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_event_media(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_event_media(UUID) TO authenticated;

-- =====================================================
-- PART 7: UPDATE TRIGGERS
-- =====================================================

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION public.update_event_media_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_event_media_timestamp ON public.event_media;
CREATE TRIGGER update_event_media_timestamp
    BEFORE UPDATE ON public.event_media
    FOR EACH ROW
    EXECUTE FUNCTION public.update_event_media_timestamp();

-- =====================================================
-- VERIFICATION
-- =====================================================

SELECT 'Complete Event Management System Installed!' as status,
       (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'event_media') as media_table,
       (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'event_highlights') as highlights_table,
       (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'event_editions') as editions_table;
