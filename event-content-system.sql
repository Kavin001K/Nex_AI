-- ============================================================
-- COMPREHENSIVE EVENT CONTENT & MEDIA SYSTEM
-- Stores posters, gallery photos, videos, and previous event media
-- ============================================================

-- ============================================================
-- 1. EVENT MEDIA TABLE - Main storage for all event media
-- ============================================================

DROP TABLE IF EXISTS public.event_media CASCADE;

CREATE TABLE public.event_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    
    -- Media details
    media_url TEXT NOT NULL,
    thumbnail_url TEXT,
    
    -- Type classification
    media_type TEXT NOT NULL CHECK (media_type IN (
        'poster',           -- Main event poster
        'cover',            -- Cover/banner image
        'gallery',          -- Event gallery photos
        'video',            -- Event videos
        'previous_photo',   -- Photos from previous editions
        'previous_video',   -- Videos from previous editions
        'highlight',        -- Highlight reel
        'teaser'            -- Teaser/promo content
    )),
    
    -- Media metadata
    title TEXT,
    description TEXT,
    duration_seconds INTEGER,          -- For videos
    file_size_bytes BIGINT,
    mime_type TEXT,
    width INTEGER,
    height INTEGER,
    
    -- Organization
    display_order INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT false,
    is_visible BOOLEAN DEFAULT true,
    
    -- Engagement
    view_count INTEGER DEFAULT 0,
    
    -- Tracking
    uploaded_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Indexes for performance (drop first to avoid conflicts)
DROP INDEX IF EXISTS idx_event_media_event;
DROP INDEX IF EXISTS idx_event_media_type;
DROP INDEX IF EXISTS idx_event_media_featured;
DROP INDEX IF EXISTS idx_event_media_order;

CREATE INDEX idx_event_media_event ON public.event_media(event_id);
CREATE INDEX idx_event_media_type ON public.event_media(media_type);
CREATE INDEX idx_event_media_featured ON public.event_media(is_featured) WHERE is_featured = true;
CREATE INDEX idx_event_media_order ON public.event_media(event_id, display_order);

-- Enable RLS
ALTER TABLE public.event_media ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 2. EVENT HIGHLIGHTS TABLE - Key moments from events
-- ============================================================

CREATE TABLE IF NOT EXISTS public.event_highlights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    
    title TEXT NOT NULL,
    description TEXT,
    media_id UUID REFERENCES public.event_media(id) ON DELETE SET NULL,
    timestamp_seconds INTEGER,  -- For video highlights
    
    highlight_type TEXT DEFAULT 'moment' CHECK (highlight_type IN (
        'moment',       -- Key moment
        'speaker',      -- Speaker highlight
        'activity',     -- Activity highlight
        'achievement',  -- Achievement/award
        'testimonial'   -- Attendee testimonial
    )),
    
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

DROP INDEX IF EXISTS idx_event_highlights_event;
CREATE INDEX idx_event_highlights_event ON public.event_highlights(event_id);
ALTER TABLE public.event_highlights ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. EVENT EDITIONS TABLE - For recurring events
-- ============================================================

CREATE TABLE IF NOT EXISTS public.event_editions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parent_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
    
    edition_name TEXT NOT NULL,        -- e.g., "Tech Summit 2023"
    edition_year INTEGER,
    edition_number INTEGER,            -- e.g., 5th edition
    
    -- Quick stats from past edition
    attendee_count INTEGER,
    highlights_summary TEXT,
    
    -- Media from this edition
    cover_image_url TEXT,
    gallery_count INTEGER DEFAULT 0,
    video_count INTEGER DEFAULT 0,
    
    event_date DATE,
    venue TEXT,
    city TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

DROP INDEX IF EXISTS idx_event_editions_parent;
CREATE INDEX idx_event_editions_parent ON public.event_editions(parent_event_id);
ALTER TABLE public.event_editions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 4. RLS POLICIES FOR EVENT_MEDIA
-- ============================================================

DROP POLICY IF EXISTS "Anyone can view visible event media" ON public.event_media;
DROP POLICY IF EXISTS "Staff can manage event media" ON public.event_media;

-- Public can view visible media
CREATE POLICY "Anyone can view visible event media"
ON public.event_media FOR SELECT
TO authenticated
USING (is_visible = true);

-- Staff (organizer+) can manage media
CREATE POLICY "Staff can manage event media"
ON public.event_media FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_media.event_id
        AND e.organizer_id = auth.uid()
    )
    OR EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_media.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator', 'organizer')
    )
);

-- ============================================================
-- 5. RLS POLICIES FOR EVENT_HIGHLIGHTS
-- ============================================================

DROP POLICY IF EXISTS "Anyone can view event highlights" ON public.event_highlights;
DROP POLICY IF EXISTS "Staff can manage highlights" ON public.event_highlights;

CREATE POLICY "Anyone can view event highlights"
ON public.event_highlights FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Staff can manage highlights"
ON public.event_highlights FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_highlights.event_id
        AND e.organizer_id = auth.uid()
    )
    OR EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_highlights.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator', 'organizer')
    )
);

-- ============================================================
-- 6. RLS POLICIES FOR EVENT_EDITIONS
-- ============================================================

DROP POLICY IF EXISTS "Anyone can view event editions" ON public.event_editions;
DROP POLICY IF EXISTS "Organizers can manage editions" ON public.event_editions;

CREATE POLICY "Anyone can view event editions"
ON public.event_editions FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can manage editions"
ON public.event_editions FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_editions.parent_event_id
        AND e.organizer_id = auth.uid()
    )
);

-- ============================================================
-- 7. FUNCTION: Get Event Media by Type
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_event_media(
    p_event_id UUID,
    p_media_type TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', em.id,
            'url', em.media_url,
            'thumbnail', em.thumbnail_url,
            'type', em.media_type,
            'title', em.title,
            'description', em.description,
            'duration', em.duration_seconds,
            'is_featured', em.is_featured,
            'view_count', em.view_count,
            'created_at', em.created_at
        ) ORDER BY em.is_featured DESC, em.display_order ASC
    ), '[]') INTO v_result
    FROM public.event_media em
    WHERE em.event_id = p_event_id
    AND em.is_visible = true
    AND (p_media_type IS NULL OR em.media_type = p_media_type);
    
    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_media TO authenticated;

-- ============================================================
-- 8. FUNCTION: Get Complete Event Details with Media
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_event_details(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_organizer RECORD;
    v_my_application RECORD;
    v_my_role TEXT;
    v_media JSONB;
    v_highlights JSONB;
    v_previous_editions JSONB;
    v_connections_attending JSONB;
    v_stats JSONB;
BEGIN
    v_user_id := auth.uid();
    
    -- Get event details
    SELECT * INTO v_event
    FROM public.events
    WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Get organizer info
    SELECT id, full_name, avatar_url, headline, job_title, company_name
    INTO v_organizer
    FROM public.profiles
    WHERE id = v_event.organizer_id;
    
    -- Get user's application if exists
    IF v_user_id IS NOT NULL THEN
        SELECT id, status, entry_pass_code, entry_time, attendance_marked_at, applied_at
        INTO v_my_application
        FROM public.event_applications
        WHERE event_id = p_event_id AND user_id = v_user_id;
        
        -- Get user's role
        v_my_role := public.get_event_role(p_event_id);
    END IF;
    
    -- Get media grouped by type
    SELECT jsonb_build_object(
        'poster', COALESCE((SELECT jsonb_agg(m) FROM (
            SELECT id, media_url as url, title FROM public.event_media 
            WHERE event_id = p_event_id AND media_type = 'poster' AND is_visible = true
            ORDER BY is_featured DESC, display_order LIMIT 5
        ) m), '[]'),
        'gallery', COALESCE((SELECT jsonb_agg(m) FROM (
            SELECT id, media_url as url, thumbnail_url as thumbnail, title 
            FROM public.event_media 
            WHERE event_id = p_event_id AND media_type IN ('gallery', 'cover') AND is_visible = true
            ORDER BY is_featured DESC, display_order LIMIT 20
        ) m), '[]'),
        'videos', COALESCE((SELECT jsonb_agg(m) FROM (
            SELECT id, media_url as url, thumbnail_url as thumbnail, title, duration_seconds as duration
            FROM public.event_media 
            WHERE event_id = p_event_id AND media_type IN ('video', 'highlight', 'teaser') AND is_visible = true
            ORDER BY is_featured DESC, display_order LIMIT 10
        ) m), '[]'),
        'previous', COALESCE((SELECT jsonb_agg(m) FROM (
            SELECT id, media_url as url, thumbnail_url as thumbnail, title, media_type as type
            FROM public.event_media 
            WHERE event_id = p_event_id AND media_type IN ('previous_photo', 'previous_video') AND is_visible = true
            ORDER BY display_order LIMIT 20
        ) m), '[]')
    ) INTO v_media;
    
    -- Get highlights
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', h.id,
            'title', h.title,
            'description', h.description,
            'type', h.highlight_type,
            'media_url', em.media_url
        ) ORDER BY h.display_order
    ), '[]') INTO v_highlights
    FROM public.event_highlights h
    LEFT JOIN public.event_media em ON em.id = h.media_id
    WHERE h.event_id = p_event_id;
    
    -- Get previous editions
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', id,
            'name', edition_name,
            'year', edition_year,
            'attendees', attendee_count,
            'cover', cover_image_url,
            'gallery_count', gallery_count,
            'video_count', video_count
        ) ORDER BY edition_year DESC
    ), '[]') INTO v_previous_editions
    FROM public.event_editions
    WHERE parent_event_id = p_event_id;
    
    -- Get connections attending
    IF v_user_id IS NOT NULL THEN
        SELECT COALESCE(jsonb_agg(
            jsonb_build_object(
                'id', p.id,
                'name', p.full_name,
                'avatar', p.avatar_url,
                'title', p.job_title
            )
        ), '[]') INTO v_connections_attending
        FROM public.connections c
        JOIN public.profiles p ON p.id = c.connected_user_id
        JOIN public.event_applications ea ON ea.user_id = c.connected_user_id AND ea.event_id = p_event_id
        WHERE c.user_id = v_user_id AND ea.status IN ('approved', 'checked_in');
    ELSE
        v_connections_attending := '[]'::jsonb;
    END IF;
    
    -- Get stats
    SELECT jsonb_build_object(
        'registered', COUNT(*) FILTER (WHERE status IN ('approved', 'checked_in', 'pending')),
        'approved', COUNT(*) FILTER (WHERE status IN ('approved', 'checked_in')),
        'checked_in', COUNT(*) FILTER (WHERE entry_time IS NOT NULL),
        'spots_left', CASE 
            WHEN v_event.max_attendees IS NOT NULL 
            THEN GREATEST(0, v_event.max_attendees - v_event.current_attendees)
            ELSE NULL
        END
    ) INTO v_stats
    FROM public.event_applications
    WHERE event_id = p_event_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'event', jsonb_build_object(
            'id', v_event.id,
            'title', v_event.title,
            'description', v_event.description,
            'cover_image', v_event.cover_image_url,
            'event_type', v_event.event_type,
            'category', v_event.category,
            'start_date', v_event.start_date,
            'end_date', v_event.end_date,
            'venue_name', v_event.venue_name,
            'address', v_event.address,
            'city', v_event.city,
            'country', v_event.country,
            'virtual_link', CASE WHEN v_my_application IS NOT NULL THEN v_event.virtual_link ELSE NULL END,
            'max_attendees', v_event.max_attendees,
            'current_attendees', v_event.current_attendees,
            'is_public', v_event.is_public,
            'created_at', v_event.created_at
        ),
        'organizer', jsonb_build_object(
            'id', v_organizer.id,
            'name', v_organizer.full_name,
            'avatar', v_organizer.avatar_url,
            'headline', v_organizer.headline,
            'title', v_organizer.job_title,
            'company', v_organizer.company_name
        ),
        'my_registration', CASE WHEN v_my_application IS NOT NULL THEN jsonb_build_object(
            'id', v_my_application.id,
            'status', v_my_application.status,
            'entry_pass', v_my_application.entry_pass_code,
            'entry_time', v_my_application.entry_time,
            'attendance_marked', v_my_application.attendance_marked_at IS NOT NULL,
            'applied_at', v_my_application.applied_at
        ) ELSE NULL END,
        'my_role', v_my_role,
        'media', v_media,
        'highlights', v_highlights,
        'previous_editions', v_previous_editions,
        'connections_attending', v_connections_attending,
        'stats', v_stats
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_details TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_details TO anon;

-- ============================================================
-- 9. FUNCTION: Register for Event (Optimized)
-- ============================================================

CREATE OR REPLACE FUNCTION public.register_for_event(
    p_event_id UUID,
    p_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing RECORD;
    v_pass_code TEXT;
    v_status TEXT;
    v_application_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Please log in to register');
    END IF;
    
    -- Get event
    SELECT * INTO v_event
    FROM public.events
    WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Check if already registered
    SELECT * INTO v_existing
    FROM public.event_applications
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing IS NOT NULL THEN
        RETURN jsonb_build_object(
            'success', false, 
            'error', 'You are already registered for this event',
            'status', v_existing.status,
            'entry_pass', v_existing.entry_pass_code
        );
    END IF;
    
    -- Check if event is full
    IF v_event.max_attendees IS NOT NULL AND v_event.current_attendees >= v_event.max_attendees THEN
        -- Add to waitlist
        v_status := 'waitlisted';
        v_pass_code := NULL;
    ELSE
        -- Approve immediately for public events
        IF v_event.is_public THEN
            v_status := 'approved';
            v_pass_code := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::text || p_event_id::text || NOW()::text) FROM 1 FOR 8));
        ELSE
            v_status := 'pending';
            v_pass_code := NULL;
        END IF;
    END IF;
    
    -- Create application
    INSERT INTO public.event_applications (
        event_id, user_id, status, message, entry_pass_code, applied_at
    ) VALUES (
        p_event_id, v_user_id, v_status, p_message, v_pass_code, NOW()
    ) RETURNING id INTO v_application_id;
    
    -- Update attendee count if approved
    IF v_status = 'approved' THEN
        UPDATE public.events
        SET current_attendees = current_attendees + 1
        WHERE id = p_event_id;
        
        -- Create participant role
        INSERT INTO public.event_roles (event_id, user_id, role)
        VALUES (p_event_id, v_user_id, 'participant')
        ON CONFLICT (event_id, user_id) DO NOTHING;
    END IF;
    
    -- Send notification
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
        v_user_id,
        CASE v_status
            WHEN 'approved' THEN 'Registration Confirmed! 🎉'
            WHEN 'waitlisted' THEN 'Added to Waitlist'
            ELSE 'Registration Pending'
        END,
        CASE v_status
            WHEN 'approved' THEN 'You are registered for ' || v_event.title || '. Your entry pass is ready!'
            WHEN 'waitlisted' THEN 'The event is full. You have been added to the waitlist for ' || v_event.title
            ELSE 'Your registration for ' || v_event.title || ' is pending approval.'
        END,
        'event_registration'
    );
    
    RETURN jsonb_build_object(
        'success', true,
        'application_id', v_application_id,
        'status', v_status,
        'entry_pass', v_pass_code,
        'message', CASE v_status
            WHEN 'approved' THEN 'You are registered! Your entry pass is ready.'
            WHEN 'waitlisted' THEN 'Added to waitlist. We will notify you when a spot opens.'
            ELSE 'Registration submitted. Awaiting approval.'
        END
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_for_event TO authenticated;

-- ============================================================
-- 10. FUNCTION: Add Event Media
-- ============================================================

CREATE OR REPLACE FUNCTION public.add_event_media(
    p_event_id UUID,
    p_media_url TEXT,
    p_media_type TEXT,
    p_title TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_thumbnail_url TEXT DEFAULT NULL,
    p_duration_seconds INTEGER DEFAULT NULL,
    p_is_featured BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role TEXT;
    v_media_id UUID;
    v_max_order INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check permission
    v_user_role := public.get_event_role(p_event_id);
    IF v_user_role IS NULL OR v_user_role NOT IN ('chairman', 'coordinator', 'organizer') THEN
        RETURN jsonb_build_object('success', false, 'error', 'You do not have permission to add media');
    END IF;
    
    -- Get max display order
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_max_order
    FROM public.event_media
    WHERE event_id = p_event_id AND media_type = p_media_type;
    
    -- Insert media
    INSERT INTO public.event_media (
        event_id, media_url, media_type, title, description, 
        thumbnail_url, duration_seconds, is_featured, display_order, uploaded_by
    ) VALUES (
        p_event_id, p_media_url, p_media_type, p_title, p_description,
        p_thumbnail_url, p_duration_seconds, p_is_featured, v_max_order, v_user_id
    ) RETURNING id INTO v_media_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'media_id', v_media_id,
        'message', 'Media added successfully'
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.add_event_media TO authenticated;

-- ============================================================
-- 11. UPDATE STORAGE BUCKET FOR VIDEOS
-- ============================================================

-- Update event-images bucket to also accept videos
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime', 'video/mpeg'
],
file_size_limit = 52428800  -- 50MB for videos
WHERE id = 'event-images';

-- ============================================================
-- SUCCESS
-- ============================================================

SELECT 'Event content & media system created successfully!' as status;
