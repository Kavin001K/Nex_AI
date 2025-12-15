-- =====================================================
-- NEX AI - COMPLETE EVENT MANAGEMENT SYSTEM
-- Version: 3.0 (Merged & Optimized)
-- Last Updated: 2025-12-15
-- =====================================================
-- This file contains ALL event-related SQL in one place:
-- 1. Events table enhancements
-- 2. Event applications table
-- 3. Event roles table
-- 4. Event media table
-- 5. Storage policies
-- 6. All RPC functions
-- 7. RLS policies
-- =====================================================

-- =====================================================
-- PART 1: PROFILES ENHANCEMENT
-- =====================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_event_organizer BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_event_host BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS host_verified_at TIMESTAMP WITH TIME ZONE;

-- =====================================================
-- PART 2: EVENTS TABLE ENHANCEMENTS
-- =====================================================

-- Core columns (if table exists, add missing columns)
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS current_attendees INTEGER DEFAULT 0;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS checked_in_count INTEGER DEFAULT 0;

-- Event status
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';
-- Note: CHECK constraint added separately to avoid errors if exists

-- Registration window
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_start_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_end_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_deadline TIMESTAMP WITH TIME ZONE;

-- Paid event support
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_paid BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS ticket_price DECIMAL(10,2) DEFAULT 0;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';

-- Approval settings
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS auto_approve BOOLEAN DEFAULT true;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN DEFAULT false;

-- Waitlist settings
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS enable_waitlist BOOLEAN DEFAULT true;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS waitlist_limit INTEGER;

-- Exit pass
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS exit_pass_required BOOLEAN DEFAULT false;

-- Timing tracking
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS actual_start_time TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS actual_end_time TIMESTAMP WITH TIME ZONE;

-- Additional settings
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS allow_guest_registration BOOLEAN DEFAULT false;

-- =====================================================
-- PART 3: EVENT APPLICATIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Status
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'waitlisted', 'cancelled', 'checked_in')),
    
    -- Application details
    message TEXT,
    answers JSONB DEFAULT '{}',
    
    -- Entry pass
    entry_pass_code TEXT UNIQUE,
    entry_pass_generated_at TIMESTAMP WITH TIME ZONE,
    
    -- Attendance tracking
    entry_time TIMESTAMP WITH TIME ZONE,
    exit_time TIMESTAMP WITH TIME ZONE,
    checked_in_at TIMESTAMP WITH TIME ZONE,
    checked_in_by UUID REFERENCES public.profiles(id),
    attendance_marked_at TIMESTAMP WITH TIME ZONE,
    
    -- Payment
    payment_status TEXT DEFAULT 'not_required' CHECK (payment_status IN ('not_required', 'pending', 'completed', 'refunded', 'failed')),
    payment_amount DECIMAL(10,2),
    payment_id TEXT,
    payment_date TIMESTAMP WITH TIME ZONE,
    
    -- Waitlist
    waitlist_position INTEGER,
    promoted_from_waitlist_at TIMESTAMP WITH TIME ZONE,
    
    -- Cancellation
    cancellation_reason TEXT,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    cancelled_by UUID REFERENCES public.profiles(id),
    
    -- Timestamps
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    UNIQUE(event_id, user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_event_applications_event ON public.event_applications(event_id);
CREATE INDEX IF NOT EXISTS idx_event_applications_user ON public.event_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_event_applications_pass ON public.event_applications(entry_pass_code);
CREATE INDEX IF NOT EXISTS idx_event_applications_status ON public.event_applications(status);

-- =====================================================
-- PART 4: EVENT ROLES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('chairman', 'coordinator', 'organizer', 'volunteer', 'participant')),
    
    -- Permissions
    can_approve_registrations BOOLEAN DEFAULT false,
    can_check_in_attendees BOOLEAN DEFAULT false,
    can_manage_staff BOOLEAN DEFAULT false,
    can_edit_event BOOLEAN DEFAULT false,
    permissions JSONB DEFAULT '{}',
    
    -- Metadata
    assigned_by UUID REFERENCES public.profiles(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    UNIQUE(event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_roles_event ON public.event_roles(event_id);
CREATE INDEX IF NOT EXISTS idx_event_roles_user ON public.event_roles(user_id);

-- =====================================================
-- PART 5: EVENT MEDIA TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('poster', 'gallery', 'video', 'previous_photo', 'cover')),
    
    title TEXT,
    description TEXT,
    thumbnail_url TEXT,
    
    is_featured BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    
    uploaded_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_event_media_event ON public.event_media(event_id);

-- =====================================================
-- PART 6: ENABLE RLS ON ALL TABLES
-- =====================================================

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_media ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PART 7: RLS POLICIES - EVENTS
-- =====================================================

DROP POLICY IF EXISTS "Public events are viewable" ON public.events;
DROP POLICY IF EXISTS "Only organizers can create events" ON public.events;
DROP POLICY IF EXISTS "Organizers can update their events" ON public.events;
DROP POLICY IF EXISTS "Organizers can delete their events" ON public.events;

CREATE POLICY "Public events are viewable"
ON public.events FOR SELECT
USING (is_public = true OR organizer_id = auth.uid());

CREATE POLICY "Only organizers can create events"
ON public.events FOR INSERT
WITH CHECK (
    auth.uid() = organizer_id
    AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
        AND (is_event_organizer = true OR is_event_host = true)
    )
);

CREATE POLICY "Organizers can update their events"
ON public.events FOR UPDATE
USING (organizer_id = auth.uid());

CREATE POLICY "Organizers can delete their events"
ON public.events FOR DELETE
USING (organizer_id = auth.uid());

-- =====================================================
-- PART 8: RLS POLICIES - EVENT APPLICATIONS
-- =====================================================

DROP POLICY IF EXISTS "Users can view own applications" ON public.event_applications;
DROP POLICY IF EXISTS "Event hosts can view applications for their events" ON public.event_applications;
DROP POLICY IF EXISTS "Users can apply to events" ON public.event_applications;
DROP POLICY IF EXISTS "Event hosts can update applications" ON public.event_applications;
DROP POLICY IF EXISTS "Staff can view event applications" ON public.event_applications;

CREATE POLICY "Users can view own applications"
ON public.event_applications FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Staff can view event applications"
ON public.event_applications FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_applications.event_id
        AND er.user_id = auth.uid()
    )
    OR
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_applications.event_id
        AND e.organizer_id = auth.uid()
    )
);

CREATE POLICY "Users can apply to events"
ON public.event_applications FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Event hosts can update applications"
ON public.event_applications FOR UPDATE
USING (
    EXISTS (
        SELECT 1 FROM public.events
        WHERE events.id = event_applications.event_id
        AND events.organizer_id = auth.uid()
    )
    OR
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_applications.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator')
    )
);

-- =====================================================
-- PART 9: RLS POLICIES - EVENT ROLES
-- =====================================================

DROP POLICY IF EXISTS "Anyone can view event roles" ON public.event_roles;
DROP POLICY IF EXISTS "Chairmen can manage roles" ON public.event_roles;

CREATE POLICY "Anyone can view event roles"
ON public.event_roles FOR SELECT
USING (true);

CREATE POLICY "Chairmen can manage roles"
ON public.event_roles FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_roles.event_id
        AND er.user_id = auth.uid()
        AND er.role = 'chairman'
    )
    OR
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_roles.event_id
        AND e.organizer_id = auth.uid()
    )
);

-- =====================================================
-- PART 10: RLS POLICIES - EVENT MEDIA
-- =====================================================

DROP POLICY IF EXISTS "Anyone can view event media" ON public.event_media;
DROP POLICY IF EXISTS "Staff can manage event media" ON public.event_media;

CREATE POLICY "Anyone can view event media"
ON public.event_media FOR SELECT
USING (true);

CREATE POLICY "Staff can manage event media"
ON public.event_media FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_media.event_id
        AND er.user_id = auth.uid()
    )
    OR
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_media.event_id
        AND e.organizer_id = auth.uid()
    )
);

-- =====================================================
-- PART 11: FUNCTION - APPLY TO EVENT
-- =====================================================

CREATE OR REPLACE FUNCTION public.apply_to_event(
    p_event_id UUID,
    p_message TEXT DEFAULT NULL,
    p_answers JSONB DEFAULT '{}'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing RECORD;
    v_current_count INTEGER;
    v_new_status TEXT;
    v_entry_pass TEXT;
    v_waitlist_position INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Check event status
    IF v_event.status NOT IN ('published', 'draft') THEN
        RETURN json_build_object('success', false, 'error', 'Event is not accepting registrations');
    END IF;
    
    -- Check if event has started
    IF v_event.start_date <= NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration closed - Event has started');
    END IF;
    
    -- Check registration window
    IF v_event.registration_start_date IS NOT NULL AND v_event.registration_start_date > NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration has not started yet');
    END IF;
    
    IF v_event.registration_deadline IS NOT NULL AND v_event.registration_deadline < NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration deadline has passed');
    END IF;
    
    -- Check existing
    SELECT * INTO v_existing
    FROM public.event_applications
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing IS NOT NULL AND v_existing.status != 'cancelled' THEN
        RETURN json_build_object('success', false, 'error', 'Already applied to this event');
    END IF;
    
    -- Check capacity
    SELECT COUNT(*) INTO v_current_count
    FROM public.event_applications
    WHERE event_id = p_event_id AND status IN ('approved', 'pending');
    
    -- Determine status
    IF v_event.max_attendees IS NOT NULL AND v_current_count >= v_event.max_attendees THEN
        IF v_event.enable_waitlist THEN
            SELECT COALESCE(MAX(waitlist_position), 0) + 1 INTO v_waitlist_position
            FROM public.event_applications
            WHERE event_id = p_event_id AND status = 'waitlisted';
            v_new_status := 'waitlisted';
        ELSE
            RETURN json_build_object('success', false, 'error', 'Event is full');
        END IF;
    ELSIF v_event.is_paid THEN
        v_new_status := 'pending';
    ELSIF v_event.requires_approval THEN
        v_new_status := 'pending';
    ELSE
        v_new_status := 'approved';
        v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::TEXT || p_event_id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    END IF;
    
    -- Insert or update
    IF v_existing IS NOT NULL THEN
        UPDATE public.event_applications
        SET status = v_new_status,
            message = p_message,
            answers = p_answers,
            entry_pass_code = v_entry_pass,
            entry_pass_generated_at = CASE WHEN v_entry_pass IS NOT NULL THEN NOW() ELSE NULL END,
            waitlist_position = v_waitlist_position,
            cancelled_at = NULL,
            cancellation_reason = NULL,
            updated_at = NOW()
        WHERE id = v_existing.id;
    ELSE
        INSERT INTO public.event_applications (
            event_id, user_id, status, message, answers,
            entry_pass_code, entry_pass_generated_at, waitlist_position
        ) VALUES (
            p_event_id, v_user_id, v_new_status, p_message, p_answers,
            v_entry_pass, CASE WHEN v_entry_pass IS NOT NULL THEN NOW() ELSE NULL END,
            v_waitlist_position
        );
    END IF;
    
    -- Update count
    IF v_new_status = 'approved' THEN
        UPDATE public.events
        SET current_attendees = COALESCE(current_attendees, 0) + 1
        WHERE id = p_event_id;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'status', v_new_status,
        'entry_pass', v_entry_pass,
        'waitlist_position', v_waitlist_position,
        'message', CASE 
            WHEN v_new_status = 'approved' THEN 'Registration successful!'
            WHEN v_new_status = 'waitlisted' THEN 'Added to waitlist at position ' || v_waitlist_position
            WHEN v_new_status = 'pending' AND v_event.is_paid THEN 'Please complete payment to confirm'
            ELSE 'Registration pending approval'
        END
    );
END;
$$;

-- =====================================================
-- PART 12: FUNCTION - SCAN EVENT QR
-- =====================================================

CREATE OR REPLACE FUNCTION public.scan_event_qr(
    p_event_id UUID,
    p_entry_pass_code TEXT,
    p_scan_type TEXT DEFAULT 'entry'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_scanner_id UUID;
    v_application RECORD;
    v_event RECORD;
    v_is_staff BOOLEAN;
BEGIN
    v_scanner_id := auth.uid();
    
    -- Check staff
    SELECT EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = p_event_id AND er.user_id = v_scanner_id
    ) INTO v_is_staff;
    
    IF NOT v_is_staff THEN
        SELECT EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = p_event_id AND e.organizer_id = v_scanner_id
        ) INTO v_is_staff;
    END IF;
    
    IF NOT v_is_staff THEN
        RETURN json_build_object('success', false, 'message', 'Not Authorized', 'error', 'You are not staff for this event');
    END IF;
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Event Not Found');
    END IF;
    
    SELECT ea.*, p.full_name, p.avatar_url, p.job_title
    INTO v_application
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id AND ea.entry_pass_code = p_entry_pass_code;
    
    IF v_application IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Invalid Pass', 'error', 'Pass code not valid');
    END IF;
    
    IF v_application.status != 'approved' THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Not Approved',
            'error', 'Registration is ' || v_application.status,
            'attendee', json_build_object('id', v_application.user_id, 'name', v_application.full_name, 'avatar', v_application.avatar_url)
        );
    END IF;
    
    IF p_scan_type = 'entry' THEN
        IF v_application.entry_time IS NOT NULL THEN
            RETURN json_build_object(
                'success', false,
                'message', 'Already Checked In',
                'error', 'Entry at ' || to_char(v_application.entry_time, 'HH:MI AM'),
                'attendee', json_build_object('id', v_application.user_id, 'name', v_application.full_name, 'avatar', v_application.avatar_url)
            );
        END IF;
        
        UPDATE public.event_applications SET entry_time = NOW() WHERE id = v_application.id;
        UPDATE public.events SET checked_in_count = COALESCE(checked_in_count, 0) + 1 WHERE id = p_event_id;
        
        RETURN json_build_object(
            'success', true,
            'action', 'entry',
            'message', 'Entry Confirmed ✓',
            'attendee', json_build_object('id', v_application.user_id, 'name', v_application.full_name, 'avatar', v_application.avatar_url, 'title', v_application.job_title)
        );
        
    ELSIF p_scan_type = 'exit' THEN
        IF NOT v_event.exit_pass_required THEN
            RETURN json_build_object('success', false, 'message', 'Exit Scan Disabled');
        END IF;
        
        IF v_application.entry_time IS NULL THEN
            RETURN json_build_object('success', false, 'message', 'No Entry Record', 'error', 'Must check in first');
        END IF;
        
        IF v_application.exit_time IS NOT NULL THEN
            RETURN json_build_object('success', false, 'message', 'Already Checked Out');
        END IF;
        
        UPDATE public.event_applications SET exit_time = NOW() WHERE id = v_application.id;
        
        RETURN json_build_object(
            'success', true,
            'action', 'exit',
            'message', 'Exit Confirmed ✓',
            'attendee', json_build_object('id', v_application.user_id, 'name', v_application.full_name, 'avatar', v_application.avatar_url)
        );
    ELSE
        RETURN json_build_object(
            'success', true,
            'action', 'attendance',
            'message', 'Valid Attendee ✓',
            'attendee', json_build_object('id', v_application.user_id, 'name', v_application.full_name, 'avatar', v_application.avatar_url)
        );
    END IF;
END;
$$;

-- =====================================================
-- PART 13: FUNCTION - GET EVENT DETAILS
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_event_details(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_organizer RECORD;
    v_application RECORD;
    v_role TEXT;
BEGIN
    v_user_id := auth.uid();
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('error', 'Event not found');
    END IF;
    
    SELECT id, full_name, avatar_url, headline, job_title, company_name
    INTO v_organizer
    FROM public.profiles WHERE id = v_event.organizer_id;
    
    IF v_user_id IS NOT NULL THEN
        SELECT id, status, entry_pass_code INTO v_application
        FROM public.event_applications
        WHERE event_id = p_event_id AND user_id = v_user_id;
        
        SELECT role INTO v_role
        FROM public.event_roles
        WHERE event_id = p_event_id AND user_id = v_user_id;
        
        IF v_role IS NULL AND v_event.organizer_id = v_user_id THEN
            v_role := 'chairman';
        END IF;
    END IF;
    
    RETURN json_build_object(
        'event', row_to_json(v_event),
        'organizer', row_to_json(v_organizer),
        'my_application', CASE WHEN v_application IS NOT NULL THEN json_build_object(
            'id', v_application.id,
            'status', v_application.status,
            'entry_pass', v_application.entry_pass_code
        ) ELSE NULL END,
        'my_role', v_role,
        'stats', json_build_object(
            'total_registered', v_event.current_attendees,
            'spots_left', CASE 
                WHEN v_event.max_attendees IS NULL THEN NULL
                ELSE GREATEST(0, v_event.max_attendees - COALESCE(v_event.current_attendees, 0))
            END
        )
    );
END;
$$;

-- =====================================================
-- PART 14: FUNCTION - ADD EVENT MEDIA
-- =====================================================

CREATE OR REPLACE FUNCTION public.add_event_media(
    p_event_id UUID,
    p_media_url TEXT,
    p_media_type TEXT,
    p_title TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_is_featured BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_media_id UUID;
    v_max_order INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_max_order
    FROM public.event_media WHERE event_id = p_event_id;
    
    INSERT INTO public.event_media (
        event_id, media_url, media_type, title, description, is_featured, display_order, uploaded_by
    ) VALUES (
        p_event_id, p_media_url, p_media_type, p_title, p_description, p_is_featured, v_max_order, v_user_id
    ) RETURNING id INTO v_media_id;
    
    RETURN v_media_id;
END;
$$;

-- =====================================================
-- PART 15: GRANT PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.apply_to_event(UUID, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scan_event_qr(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_details(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_event_media(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;

-- =====================================================
-- PART 16: UPDATE ROLE PERMISSIONS
-- =====================================================

UPDATE public.event_roles SET
    can_approve_registrations = CASE WHEN role IN ('chairman', 'coordinator') THEN true ELSE false END,
    can_check_in_attendees = CASE WHEN role IN ('chairman', 'coordinator', 'organizer', 'volunteer') THEN true ELSE false END,
    can_manage_staff = CASE WHEN role = 'chairman' THEN true ELSE false END,
    can_edit_event = CASE WHEN role IN ('chairman', 'coordinator') THEN true ELSE false END
WHERE can_approve_registrations IS NULL OR can_approve_registrations = false;

-- =====================================================
-- VERIFICATION
-- =====================================================

SELECT 'EVENT SYSTEM COMPLETE!' as status,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = 'events') as event_columns,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = 'event_applications') as app_columns,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_name IN ('event_applications', 'event_roles', 'event_media')) as tables_created;
