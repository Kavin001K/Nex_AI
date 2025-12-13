-- ============================================================
-- COMPREHENSIVE APP OPTIMIZATION SQL
-- Run this in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- 1. Add Event Host Privilege to Profiles
-- ============================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'is_event_host') THEN
        ALTER TABLE public.profiles ADD COLUMN is_event_host BOOLEAN DEFAULT false;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'host_verified_at') THEN
        ALTER TABLE public.profiles ADD COLUMN host_verified_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- ============================================================
-- 2. Event Applications Table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.event_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Application Status
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'waitlisted', 'checked_in')),
    
    -- Application Details
    message TEXT, -- Why they want to attend
    answers JSONB DEFAULT '{}', -- Answers to event-specific questions
    
    -- Entry Pass (generated after approval)
    entry_pass_code TEXT UNIQUE, -- Unique QR code for entry
    entry_pass_generated_at TIMESTAMP WITH TIME ZONE,
    
    -- Check-in tracking
    checked_in_at TIMESTAMP WITH TIME ZONE,
    checked_in_by UUID REFERENCES public.profiles(id),
    
    -- Timestamps
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    -- Prevent duplicate applications
    UNIQUE(event_id, user_id)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_event_applications_event ON public.event_applications(event_id);
CREATE INDEX IF NOT EXISTS idx_event_applications_user ON public.event_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_event_applications_pass ON public.event_applications(entry_pass_code);

-- Enable RLS
ALTER TABLE public.event_applications ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. Event Applications RLS Policies
-- ============================================================

DROP POLICY IF EXISTS "Users can view own applications" ON public.event_applications;
DROP POLICY IF EXISTS "Event hosts can view all applications for their events" ON public.event_applications;
DROP POLICY IF EXISTS "Users can apply to events" ON public.event_applications;
DROP POLICY IF EXISTS "Event hosts can update applications" ON public.event_applications;

-- Users can view their own applications
CREATE POLICY "Users can view own applications"
    ON public.event_applications FOR SELECT
    USING (auth.uid() = user_id);

-- Event hosts can view all applications for their events
CREATE POLICY "Event hosts can view applications for their events"
    ON public.event_applications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_applications.event_id
            AND events.organizer_id = auth.uid()
        )
    );

-- Users can apply to events
CREATE POLICY "Users can apply to events"
    ON public.event_applications FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Event hosts can update applications for their events
CREATE POLICY "Event hosts can update applications"
    ON public.event_applications FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.events
            WHERE events.id = event_applications.event_id
            AND events.organizer_id = auth.uid()
        )
    );

-- ============================================================
-- 4. Events RLS Policies (Updated)
-- ============================================================

DROP POLICY IF EXISTS "Anyone can view public events" ON public.events;
DROP POLICY IF EXISTS "Event hosts can create events" ON public.events;
DROP POLICY IF EXISTS "Event hosts can update own events" ON public.events;
DROP POLICY IF EXISTS "Event hosts can delete own events" ON public.events;

-- Anyone can view public events
CREATE POLICY "Anyone can view public events"
    ON public.events FOR SELECT
    USING (is_public = true OR organizer_id = auth.uid());

-- Only verified event hosts can create events
CREATE POLICY "Event hosts can create events"
    ON public.events FOR INSERT
    WITH CHECK (
        auth.uid() = organizer_id
        AND EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
            AND is_event_host = true
        )
    );

-- Event hosts can update their own events
CREATE POLICY "Event hosts can update own events"
    ON public.events FOR UPDATE
    USING (organizer_id = auth.uid());

-- Event hosts can delete their own events
CREATE POLICY "Event hosts can delete own events"
    ON public.events FOR DELETE
    USING (organizer_id = auth.uid());

-- ============================================================
-- 5. Function: Apply to Event
-- ============================================================

CREATE OR REPLACE FUNCTION public.apply_to_event(
    p_event_id UUID,
    p_message TEXT DEFAULT NULL,
    p_answers JSONB DEFAULT '{}'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing UUID;
    v_application_id UUID;
    v_entry_pass TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check if event exists and is open
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    IF v_event.start_date < NOW() THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event has already started');
    END IF;
    
    -- Check if already applied
    SELECT id INTO v_existing FROM public.event_applications 
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already applied to this event');
    END IF;
    
    -- Check capacity
    IF v_event.max_attendees IS NOT NULL AND v_event.current_attendees >= v_event.max_attendees THEN
        -- Add to waitlist
        INSERT INTO public.event_applications (event_id, user_id, message, answers, status)
        VALUES (p_event_id, v_user_id, p_message, p_answers, 'waitlisted')
        RETURNING id INTO v_application_id;
        
        RETURN jsonb_build_object('success', true, 'status', 'waitlisted', 'application_id', v_application_id);
    END IF;
    
    -- Generate entry pass code
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8));
    
    -- Create application (auto-approve for public events without registration required)
    INSERT INTO public.event_applications (
        event_id, user_id, message, answers, 
        status, entry_pass_code, entry_pass_generated_at
    )
    VALUES (
        p_event_id, v_user_id, p_message, p_answers,
        'approved', v_entry_pass, NOW()
    )
    RETURNING id INTO v_application_id;
    
    -- Update attendee count
    UPDATE public.events 
    SET current_attendees = COALESCE(current_attendees, 0) + 1
    WHERE id = p_event_id;
    
    -- Notify event organizer
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        v_event.organizer_id,
        'New Event Registration! 🎉',
        'Someone registered for your event: ' || v_event.title,
        'event_registration',
        v_user_id
    );
    
    RETURN jsonb_build_object(
        'success', true, 
        'status', 'approved',
        'application_id', v_application_id,
        'entry_pass', v_entry_pass
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_to_event TO authenticated;

-- ============================================================
-- 6. Function: Verify Entry Pass (for scanning at event)
-- ============================================================

CREATE OR REPLACE FUNCTION public.verify_entry_pass(
    p_entry_pass_code TEXT,
    p_event_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_scanner_id UUID;
    v_application RECORD;
    v_attendee RECORD;
    v_event RECORD;
BEGIN
    v_scanner_id := auth.uid();
    
    IF v_scanner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check if scanner is the event organizer
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    IF v_event.organizer_id != v_scanner_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only event organizer can scan entry passes');
    END IF;
    
    -- Find the application
    SELECT * INTO v_application 
    FROM public.event_applications 
    WHERE entry_pass_code = p_entry_pass_code AND event_id = p_event_id;
    
    IF v_application IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid entry pass');
    END IF;
    
    IF v_application.status != 'approved' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Application not approved');
    END IF;
    
    IF v_application.checked_in_at IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already checked in', 'checked_in_at', v_application.checked_in_at);
    END IF;
    
    -- Get attendee info
    SELECT full_name, avatar_url, job_title, company_name INTO v_attendee
    FROM public.profiles WHERE id = v_application.user_id;
    
    -- Mark as checked in
    UPDATE public.event_applications
    SET 
        status = 'checked_in',
        checked_in_at = NOW(),
        checked_in_by = v_scanner_id
    WHERE id = v_application.id;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Check-in successful!',
        'attendee', jsonb_build_object(
            'id', v_application.user_id,
            'name', v_attendee.full_name,
            'avatar', v_attendee.avatar_url,
            'title', v_attendee.job_title,
            'company', v_attendee.company_name
        )
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_entry_pass TO authenticated;

-- ============================================================
-- 7. Function: Disconnect from Connection
-- ============================================================

CREATE OR REPLACE FUNCTION public.disconnect_connection(
    p_connection_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Delete both directions of the connection
    DELETE FROM public.connections 
    WHERE (user_id = v_user_id AND connected_user_id = p_connection_user_id)
       OR (user_id = p_connection_user_id AND connected_user_id = v_user_id);
    
    -- Decrement connection counts
    UPDATE public.profiles
    SET connection_count = GREATEST(0, COALESCE(connection_count, 0) - 1)
    WHERE id IN (v_user_id, p_connection_user_id);
    
    RETURN jsonb_build_object('success', true, 'message', 'Disconnected successfully');
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.disconnect_connection TO authenticated;

-- ============================================================
-- 8. Make User an Event Host (Admin function)
-- ============================================================

CREATE OR REPLACE FUNCTION public.make_event_host(
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.profiles
    SET is_event_host = true, host_verified_at = NOW()
    WHERE id = p_user_id;
    
    RETURN jsonb_build_object('success', true, 'message', 'User is now an event host');
END;
$$;

-- Only allow service role to call this
REVOKE EXECUTE ON FUNCTION public.make_event_host FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.make_event_host FROM anon;

-- ============================================================
-- 9. Get Event Applications (for event host)
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_event_applications(
    p_event_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_applications JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check if user is the event organizer
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    IF v_event.organizer_id != v_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only event organizer can view applications');
    END IF;
    
    -- Get all applications with user info
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', ea.id,
            'status', ea.status,
            'message', ea.message,
            'applied_at', ea.applied_at,
            'checked_in_at', ea.checked_in_at,
            'entry_pass_code', ea.entry_pass_code,
            'user', jsonb_build_object(
                'id', p.id,
                'name', p.full_name,
                'avatar', p.avatar_url,
                'title', p.job_title,
                'company', p.company_name,
                'email', p.email
            )
        ) ORDER BY ea.applied_at DESC
    ), '[]') INTO v_applications
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'total', (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id),
        'approved', (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id AND status = 'approved'),
        'checked_in', (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id AND status = 'checked_in'),
        'applications', v_applications
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_applications TO authenticated;

-- ============================================================
-- 10. Storage Buckets & Policies (Public Access for Files)
-- ============================================================

-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('event-images', 'event-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Drop existing storage policies to avoid conflicts
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own avatars" ON storage.objects;
DROP POLICY IF EXISTS "Public Read Access" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;

-- Public read access to all buckets
CREATE POLICY "Public Read Access"
ON storage.objects FOR SELECT
USING (bucket_id IN ('avatars', 'resumes', 'event-images', 'documents'));

-- Authenticated users can upload to their own folder
CREATE POLICY "Authenticated Upload"
ON storage.objects FOR INSERT
WITH CHECK (
    auth.role() = 'authenticated'
    AND (
        -- Avatars: user can only upload to their own folder
        (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
        OR
        -- Resumes: user can only upload to their own folder
        (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text)
        OR
        -- Documents: user can only upload to their own folder
        (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text)
        OR
        -- Event images: event hosts can upload
        (bucket_id = 'event-images' AND EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_event_host = true
        ))
    )
);

-- Users can update their own files
CREATE POLICY "Authenticated Update"
ON storage.objects FOR UPDATE
USING (
    auth.role() = 'authenticated'
    AND (
        (bucket_id IN ('avatars', 'resumes', 'documents') AND (storage.foldername(name))[1] = auth.uid()::text)
        OR
        (bucket_id = 'event-images' AND EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_event_host = true
        ))
    )
);

-- Users can delete their own files
CREATE POLICY "Authenticated Delete"
ON storage.objects FOR DELETE
USING (
    auth.role() = 'authenticated'
    AND (
        (bucket_id IN ('avatars', 'resumes', 'documents') AND (storage.foldername(name))[1] = auth.uid()::text)
        OR
        (bucket_id = 'event-images' AND EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_event_host = true
        ))
    )
);

-- ============================================================
-- 11. Profiles RLS - Public Viewing
-- ============================================================

DROP POLICY IF EXISTS "Public profiles are viewable" ON public.profiles;
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;

-- Anyone can view public profiles
CREATE POLICY "Anyone can view profiles"
ON public.profiles FOR SELECT
USING (is_public = true OR id = auth.uid());

-- ============================================================
-- Success
-- ============================================================

SELECT 'Events system, storage buckets, disconnect function, and all optimizations applied successfully!' as status;
