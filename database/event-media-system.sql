-- =====================================================
-- NEX AI - EVENT MEDIA SYSTEM (IDEMPOTENT)
-- =====================================================
-- Run this script multiple times without errors.
-- It drops everything first, then recreates.
-- =====================================================

-- =====================================================
-- PART 1: DROP EXISTING FUNCTION (if exists)
-- =====================================================

DROP FUNCTION IF EXISTS public.add_event_media(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN);

-- =====================================================
-- PART 2: CREATE EVENT_MEDIA TABLE (if not exists)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'gallery', -- 'poster', 'gallery', 'video', 'previous_photo'
    title TEXT,
    description TEXT,
    thumbnail_url TEXT,
    duration_seconds INTEGER, -- For videos
    is_featured BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    uploaded_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes (IF NOT EXISTS is implicit for CREATE INDEX IF NOT EXISTS)
CREATE INDEX IF NOT EXISTS idx_event_media_event ON public.event_media(event_id);
CREATE INDEX IF NOT EXISTS idx_event_media_type ON public.event_media(media_type);
CREATE INDEX IF NOT EXISTS idx_event_media_order ON public.event_media(display_order);

-- =====================================================
-- PART 3: ENABLE RLS
-- =====================================================

ALTER TABLE public.event_media ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PART 4: DROP ALL EXISTING POLICIES
-- =====================================================

DROP POLICY IF EXISTS "Anyone can view event media" ON public.event_media;
DROP POLICY IF EXISTS "Staff can insert event media" ON public.event_media;
DROP POLICY IF EXISTS "Staff can update event media" ON public.event_media;
DROP POLICY IF EXISTS "Staff can delete event media" ON public.event_media;

-- =====================================================
-- PART 5: CREATE RLS POLICIES
-- =====================================================

-- Anyone can view media for public events
CREATE POLICY "Anyone can view event media"
ON public.event_media FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_media.event_id
        AND (e.is_public = true OR e.organizer_id = auth.uid())
    )
    OR
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_media.event_id
        AND er.user_id = auth.uid()
    )
);

-- Event staff can insert media
CREATE POLICY "Staff can insert event media"
ON public.event_media FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_media.event_id
        AND e.organizer_id = auth.uid()
    )
    OR
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_media.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator', 'organizer')
    )
);

-- Event staff can update media
CREATE POLICY "Staff can update event media"
ON public.event_media FOR UPDATE
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_media.event_id
        AND e.organizer_id = auth.uid()
    )
    OR
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_media.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator', 'organizer')
    )
);

-- Event staff can delete media
CREATE POLICY "Staff can delete event media"
ON public.event_media FOR DELETE
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_media.event_id
        AND e.organizer_id = auth.uid()
    )
    OR
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_media.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator')
    )
);

-- =====================================================
-- PART 6: CREATE RPC FUNCTION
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
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_can_add BOOLEAN := false;
    v_next_order INTEGER;
    v_new_id UUID;
BEGIN
    -- Check if user is organizer or has role
    SELECT EXISTS (
        SELECT 1 FROM public.events WHERE id = p_event_id AND organizer_id = v_user_id
    ) OR EXISTS (
        SELECT 1 FROM public.event_roles 
        WHERE event_id = p_event_id 
        AND user_id = v_user_id 
        AND role IN ('chairman', 'coordinator', 'organizer')
    ) INTO v_can_add;

    IF NOT v_can_add THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized to add media');
    END IF;

    -- Get next display order
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_next_order
    FROM public.event_media
    WHERE event_id = p_event_id;

    -- Insert the media
    INSERT INTO public.event_media (
        event_id,
        media_url,
        media_type,
        title,
        description,
        thumbnail_url,
        duration_seconds,
        is_featured,
        display_order,
        uploaded_by
    ) VALUES (
        p_event_id,
        p_media_url,
        p_media_type,
        p_title,
        p_description,
        p_thumbnail_url,
        p_duration_seconds,
        p_is_featured,
        v_next_order,
        v_user_id
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object(
        'success', true,
        'media_id', v_new_id,
        'display_order', v_next_order
    );
END;
$$;

-- =====================================================
-- PART 7: GRANT PERMISSIONS
-- =====================================================

GRANT SELECT ON public.event_media TO authenticated;
GRANT INSERT ON public.event_media TO authenticated;
GRANT UPDATE ON public.event_media TO authenticated;
GRANT DELETE ON public.event_media TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_event_media(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN) TO authenticated;

-- =====================================================
-- DONE! Script completed successfully.
-- =====================================================
