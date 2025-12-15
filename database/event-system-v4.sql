-- =====================================================
-- NEX AI - EVENT SYSTEM V4.0 (RECURSION-FREE)
-- =====================================================
-- FIXES:
-- 1. Infinite recursion in RLS policies
-- 2. Smart event lifecycle
-- 3. Paid event support
-- 4. Role-based access
-- =====================================================

-- =====================================================
-- PART 0: ADD REQUIRED COLUMNS TO PROFILES
-- =====================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_event_organizer BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_event_host BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS host_verified_at TIMESTAMP WITH TIME ZONE;

-- =====================================================
-- PART 1: DROP ALL POLICIES FIRST (before functions!)
-- =====================================================

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'event_applications' LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || pol.policyname || '" ON public.event_applications';
    END LOOP;
    FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'event_roles' LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || pol.policyname || '" ON public.event_roles';
    END LOOP;
    FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'events' LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || pol.policyname || '" ON public.events';
    END LOOP;
END $$;

-- =====================================================
-- PART 2: DROP ALL EXISTING FUNCTIONS (with CASCADE)
-- =====================================================

DROP FUNCTION IF EXISTS public.is_event_staff(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.is_event_organizer(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.is_event_organizer() CASCADE;
DROP FUNCTION IF EXISTS public.get_user_event_role(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.compute_event_status(TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE, BOOLEAN) CASCADE;
DROP FUNCTION IF EXISTS public.update_event_status_trigger() CASCADE;
DROP FUNCTION IF EXISTS public.register_for_event(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.apply_to_event(UUID, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.get_my_tickets() CASCADE;
DROP FUNCTION IF EXISTS public.check_registration_status(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.scan_ticket_qr(UUID, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.scan_event_qr(UUID, TEXT, TEXT) CASCADE;

-- =====================================================
-- PART 3: HELPER FUNCTIONS (SECURITY DEFINER)
-- =====================================================

CREATE OR REPLACE FUNCTION public.is_event_staff(
    p_event_id UUID,
    p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_roles
        WHERE event_id = p_event_id 
        AND user_id = p_user_id
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id 
        AND organizer_id = p_user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.is_event_organizer(
    p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT COALESCE(
        (SELECT is_event_organizer OR is_event_host 
         FROM public.profiles 
         WHERE id = p_user_id),
        false
    );
$$;

CREATE OR REPLACE FUNCTION public.get_user_event_role(
    p_event_id UUID,
    p_user_id UUID DEFAULT auth.uid()
)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT COALESCE(
        (SELECT role FROM public.event_roles 
         WHERE event_id = p_event_id AND user_id = p_user_id),
        (SELECT 'chairman' FROM public.events 
         WHERE id = p_event_id AND organizer_id = p_user_id),
        NULL
    );
$$;

-- =====================================================
-- PART 3: EVENTS TABLE SCHEMA UPDATE
-- =====================================================

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS event_type TEXT DEFAULT 'free';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS price DECIMAL(10,2) DEFAULT 0;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_start_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_end_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS event_status TEXT DEFAULT 'upcoming';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_paid BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS current_attendees INTEGER DEFAULT 0;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';

-- =====================================================
-- PART 4: EVENT STATUS COMPUTE FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION public.compute_event_status(
    p_start_date TIMESTAMP WITH TIME ZONE,
    p_end_date TIMESTAMP WITH TIME ZONE,
    p_cancelled BOOLEAN DEFAULT false
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT CASE
        WHEN p_cancelled THEN 'cancelled'
        WHEN NOW() > p_end_date THEN 'completed'
        WHEN NOW() >= p_start_date AND NOW() <= p_end_date THEN 'ongoing'
        ELSE 'upcoming'
    END;
$$;

-- =====================================================
-- PART 5: EVENT APPLICATIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending',
    entry_pass_code TEXT UNIQUE,
    entry_pass_generated_at TIMESTAMP WITH TIME ZONE,
    payment_status TEXT DEFAULT 'not_required',
    payment_id TEXT,
    payment_amount DECIMAL(10,2),
    entry_time TIMESTAMP WITH TIME ZONE,
    exit_time TIMESTAMP WITH TIME ZONE,
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_apps_event ON public.event_applications(event_id);
CREATE INDEX IF NOT EXISTS idx_event_apps_user ON public.event_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_event_apps_pass ON public.event_applications(entry_pass_code);

-- =====================================================
-- PART 6: EVENT ROLES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.event_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    assigned_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_roles_event ON public.event_roles(event_id);
CREATE INDEX IF NOT EXISTS idx_event_roles_user ON public.event_roles(user_id);

-- =====================================================
-- PART 7: ENABLE RLS
-- =====================================================

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_roles ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PART 8: DROP ALL EXISTING POLICIES
-- =====================================================

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'event_applications' LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || pol.policyname || '" ON public.event_applications';
    END LOOP;
    FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'event_roles' LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || pol.policyname || '" ON public.event_roles';
    END LOOP;
    FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'events' LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || pol.policyname || '" ON public.events';
    END LOOP;
END $$;

-- =====================================================
-- PART 9: CREATE NEW RLS POLICIES
-- =====================================================

-- Events policies
CREATE POLICY "events_select" ON public.events FOR SELECT
    USING (is_public = true OR organizer_id = auth.uid() OR public.is_event_staff(id));

CREATE POLICY "events_insert" ON public.events FOR INSERT
    WITH CHECK (organizer_id = auth.uid() AND public.is_event_organizer());

CREATE POLICY "events_update" ON public.events FOR UPDATE
    USING (organizer_id = auth.uid() OR public.is_event_staff(id));

CREATE POLICY "events_delete" ON public.events FOR DELETE
    USING (organizer_id = auth.uid());

-- Event applications policies
CREATE POLICY "apps_select_own" ON public.event_applications FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "apps_select_staff" ON public.event_applications FOR SELECT
    USING (public.is_event_staff(event_id));

CREATE POLICY "apps_insert" ON public.event_applications FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "apps_update_staff" ON public.event_applications FOR UPDATE
    USING (public.is_event_staff(event_id));

CREATE POLICY "apps_delete_own" ON public.event_applications FOR DELETE
    USING (user_id = auth.uid());

-- Event roles policies
CREATE POLICY "roles_select" ON public.event_roles FOR SELECT
    USING (true);

CREATE POLICY "roles_manage" ON public.event_roles FOR ALL
    USING (
        EXISTS (SELECT 1 FROM public.events WHERE id = event_id AND organizer_id = auth.uid())
        OR public.get_user_event_role(event_id) = 'chairman'
    );

-- =====================================================
-- PART 10: REGISTRATION FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION public.register_for_event(
    p_event_id UUID,
    p_payment_id TEXT DEFAULT NULL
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
    v_entry_pass TEXT;
    v_status TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'NOT_AUTHENTICATED', 'message', 'Please login to register');
    END IF;
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'EVENT_NOT_FOUND', 'message', 'Event not found');
    END IF;
    
    -- Check if event ended
    IF v_event.end_date < NOW() THEN
        RETURN json_build_object('success', false, 'error', 'EVENT_ENDED', 'message', 'This event has already ended');
    END IF;
    
    -- Check registration window
    IF v_event.registration_end_date IS NOT NULL AND NOW() > v_event.registration_end_date THEN
        RETURN json_build_object('success', false, 'error', 'REGISTRATION_CLOSED', 'message', 'Registration has closed');
    END IF;
    
    -- Check if already registered
    SELECT * INTO v_existing FROM public.event_applications 
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing IS NOT NULL AND v_existing.status != 'cancelled' THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'ALREADY_REGISTERED', 
            'message', 'You are already registered for this event',
            'ticket', json_build_object(
                'id', v_existing.id,
                'status', v_existing.status,
                'entry_pass', v_existing.entry_pass_code
            )
        );
    END IF;
    
    -- Check capacity
    SELECT COUNT(*) INTO v_current_count 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND status IN ('approved', 'pending');
    
    IF v_event.max_attendees IS NOT NULL AND v_current_count >= v_event.max_attendees THEN
        RETURN json_build_object('success', false, 'error', 'EVENT_FULL', 'message', 'Sorry, this event is full');
    END IF;
    
    -- Check payment for paid events
    IF (v_event.event_type = 'paid' OR v_event.is_paid = true) AND (p_payment_id IS NULL OR p_payment_id = '') THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'PAYMENT_REQUIRED', 
            'message', 'Payment required for this event',
            'price', v_event.price,
            'currency', v_event.currency
        );
    END IF;
    
    v_status := 'approved';
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::TEXT || p_event_id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    
    -- Insert or update
    IF v_existing IS NOT NULL THEN
        UPDATE public.event_applications
        SET status = v_status,
            entry_pass_code = v_entry_pass,
            entry_pass_generated_at = NOW(),
            payment_status = CASE WHEN v_event.is_paid THEN 'completed' ELSE 'not_required' END,
            payment_id = p_payment_id,
            payment_amount = v_event.price,
            updated_at = NOW()
        WHERE id = v_existing.id;
    ELSE
        INSERT INTO public.event_applications (
            event_id, user_id, status, entry_pass_code, entry_pass_generated_at,
            payment_status, payment_id, payment_amount
        ) VALUES (
            p_event_id, v_user_id, v_status, v_entry_pass, NOW(),
            CASE WHEN v_event.is_paid THEN 'completed' ELSE 'not_required' END,
            p_payment_id, v_event.price
        );
    END IF;
    
    -- Update attendee count
    UPDATE public.events 
    SET current_attendees = COALESCE(current_attendees, 0) + 1
    WHERE id = p_event_id;
    
    RETURN json_build_object(
        'success', true,
        'message', 'Registration successful!',
        'entry_pass', v_entry_pass
    );
END;
$$;

-- =====================================================
-- PART 11: GET MY TICKETS FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_my_tickets()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_tickets JSON;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT json_agg(ticket ORDER BY start_date DESC)
    INTO v_tickets
    FROM (
        SELECT json_build_object(
            'ticket_id', ea.id,
            'entry_pass', ea.entry_pass_code,
            'status', ea.status,
            'payment_status', ea.payment_status,
            'registered_at', ea.applied_at,
            'event', json_build_object(
                'id', e.id,
                'title', e.title,
                'cover_image', e.cover_image_url,
                'start_date', e.start_date,
                'end_date', e.end_date,
                'venue_name', e.venue_name,
                'city', e.city,
                'event_type', e.event_type,
                'event_status', CASE 
                    WHEN e.status = 'cancelled' THEN 'cancelled'
                    WHEN NOW() > e.end_date THEN 'completed'
                    WHEN NOW() >= e.start_date THEN 'ongoing'
                    ELSE 'upcoming'
                END,
                'is_paid', e.is_paid,
                'price', e.price
            )
        ) as ticket,
        e.start_date
        FROM public.event_applications ea
        JOIN public.events e ON e.id = ea.event_id
        WHERE ea.user_id = v_user_id
        AND ea.status IN ('approved', 'pending')
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'tickets', COALESCE(v_tickets, '[]'::json)
    );
END;
$$;

-- =====================================================
-- PART 12: CHECK REGISTRATION STATUS
-- =====================================================

CREATE OR REPLACE FUNCTION public.check_registration_status(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_registration RECORD;
    v_current_count INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('can_register', false, 'reason', 'EVENT_NOT_FOUND');
    END IF;
    
    -- Check if already registered
    SELECT * INTO v_registration 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND user_id = v_user_id AND status != 'cancelled';
    
    IF v_registration IS NOT NULL THEN
        RETURN json_build_object(
            'can_register', false,
            'reason', 'ALREADY_REGISTERED',
            'is_registered', true,
            'ticket', json_build_object(
                'id', v_registration.id,
                'status', v_registration.status,
                'entry_pass', v_registration.entry_pass_code
            )
        );
    END IF;
    
    -- Check if event ended
    IF v_event.end_date < NOW() THEN
        RETURN json_build_object('can_register', false, 'reason', 'EVENT_ENDED');
    END IF;
    
    -- Check registration window
    IF v_event.registration_end_date IS NOT NULL AND NOW() > v_event.registration_end_date THEN
        RETURN json_build_object('can_register', false, 'reason', 'REGISTRATION_CLOSED');
    END IF;
    
    -- Check capacity
    SELECT COUNT(*) INTO v_current_count 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND status IN ('approved', 'pending');
    
    IF v_event.max_attendees IS NOT NULL AND v_current_count >= v_event.max_attendees THEN
        RETURN json_build_object('can_register', false, 'reason', 'EVENT_FULL');
    END IF;
    
    RETURN json_build_object(
        'can_register', true,
        'is_paid', v_event.is_paid OR v_event.event_type = 'paid',
        'price', v_event.price,
        'currency', v_event.currency,
        'spots_left', CASE 
            WHEN v_event.max_attendees IS NULL THEN NULL
            ELSE v_event.max_attendees - v_current_count
        END
    );
END;
$$;

-- =====================================================
-- PART 13: SCAN TICKET QR
-- =====================================================

CREATE OR REPLACE FUNCTION public.scan_ticket_qr(
    p_event_id UUID,
    p_entry_pass TEXT,
    p_scan_type TEXT DEFAULT 'entry'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_scanner_id UUID;
    v_app RECORD;
BEGIN
    v_scanner_id := auth.uid();
    
    IF NOT public.is_event_staff(p_event_id, v_scanner_id) THEN
        RETURN json_build_object('success', false, 'error', 'NOT_AUTHORIZED', 'message', 'Not authorized to scan');
    END IF;
    
    SELECT ea.*, p.full_name, p.avatar_url, p.job_title
    INTO v_app
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id AND ea.entry_pass_code = p_entry_pass;
    
    IF v_app IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'INVALID_TICKET', 'message', 'Invalid ticket');
    END IF;
    
    IF v_app.status != 'approved' THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'TICKET_NOT_APPROVED', 
            'message', 'Ticket status: ' || v_app.status,
            'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url)
        );
    END IF;
    
    IF p_scan_type = 'entry' THEN
        IF v_app.entry_time IS NOT NULL THEN
            RETURN json_build_object(
                'success', false, 
                'error', 'ALREADY_CHECKED_IN',
                'message', 'Already checked in',
                'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url)
            );
        END IF;
        
        UPDATE public.event_applications SET entry_time = NOW() WHERE id = v_app.id;
        
        RETURN json_build_object(
            'success', true,
            'action', 'entry',
            'message', 'Entry confirmed!',
            'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url, 'title', v_app.job_title)
        );
    ELSE
        UPDATE public.event_applications SET exit_time = NOW() WHERE id = v_app.id;
        
        RETURN json_build_object(
            'success', true,
            'action', 'exit',
            'message', 'Exit confirmed!',
            'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url)
        );
    END IF;
END;
$$;

-- =====================================================
-- PART 14: GRANT PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.is_event_staff(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_event_organizer(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_event_role(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.compute_event_status(TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_for_event(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_tickets() TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_registration_status(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scan_ticket_qr(UUID, TEXT, TEXT) TO authenticated;

-- =====================================================
-- DONE!
-- =====================================================

SELECT 'EVENT SYSTEM V4 COMPLETE!' as status;
