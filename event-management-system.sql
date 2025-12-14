-- ============================================================
-- COMPREHENSIVE EVENT MANAGEMENT SYSTEM
-- Role Hierarchy: Chairman > Coordinator > Organizer > Volunteer > Participant
-- ============================================================

-- ============================================================
-- 1. EVENT ROLES TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.event_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Role hierarchy: chairman, coordinator, organizer, volunteer, participant
    role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('chairman', 'coordinator', 'organizer', 'volunteer', 'participant')),
    
    -- Assigned by (for tracking who gave the role)
    assigned_by UUID REFERENCES public.profiles(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    -- Prevent duplicate roles for same user in same event
    UNIQUE(event_id, user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_event_roles_event ON public.event_roles(event_id);
CREATE INDEX IF NOT EXISTS idx_event_roles_user ON public.event_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_event_roles_role ON public.event_roles(role);

-- Enable RLS
ALTER TABLE public.event_roles ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 2. EVENT PHOTOS TABLE (for gallery)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.event_photos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    photo_url TEXT NOT NULL,
    caption TEXT,
    photo_type TEXT DEFAULT 'gallery' CHECK (photo_type IN ('poster', 'cover', 'gallery', 'previous')),
    uploaded_by UUID REFERENCES public.profiles(id),
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_event_photos_event ON public.event_photos(event_id);
ALTER TABLE public.event_photos ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. UPDATE EVENT_APPLICATIONS TABLE
-- ============================================================

-- Add attendance tracking columns if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'event_applications' AND column_name = 'attendance_marked_at') THEN
        ALTER TABLE public.event_applications ADD COLUMN attendance_marked_at TIMESTAMP WITH TIME ZONE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'event_applications' AND column_name = 'attendance_marked_by') THEN
        ALTER TABLE public.event_applications ADD COLUMN attendance_marked_by UUID REFERENCES public.profiles(id);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'event_applications' AND column_name = 'entry_time') THEN
        ALTER TABLE public.event_applications ADD COLUMN entry_time TIMESTAMP WITH TIME ZONE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'event_applications' AND column_name = 'exit_time') THEN
        ALTER TABLE public.event_applications ADD COLUMN exit_time TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- ============================================================
-- 4. RLS POLICIES FOR EVENT_ROLES
-- ============================================================

DROP POLICY IF EXISTS "Users can view event roles" ON public.event_roles;
DROP POLICY IF EXISTS "Chairman can manage roles" ON public.event_roles;

-- Anyone can view roles for events they're part of
CREATE POLICY "Users can view event roles"
ON public.event_roles FOR SELECT
TO authenticated
USING (
    user_id = auth.uid()
    OR EXISTS (
        SELECT 1 FROM public.event_applications
        WHERE event_applications.event_id = event_roles.event_id
        AND event_applications.user_id = auth.uid()
    )
    OR EXISTS (
        SELECT 1 FROM public.events
        WHERE events.id = event_roles.event_id
        AND events.organizer_id = auth.uid()
    )
);

-- Chairman/Organizer can manage roles
CREATE POLICY "Chairman can manage roles"
ON public.event_roles FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.events
        WHERE events.id = event_roles.event_id
        AND events.organizer_id = auth.uid()
    )
    OR EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = event_roles.event_id
        AND er.user_id = auth.uid()
        AND er.role IN ('chairman', 'coordinator')
    )
);

-- ============================================================
-- 5. RLS POLICIES FOR EVENT_PHOTOS
-- ============================================================

DROP POLICY IF EXISTS "Anyone can view event photos" ON public.event_photos;
DROP POLICY IF EXISTS "Staff can manage photos" ON public.event_photos;

CREATE POLICY "Anyone can view event photos"
ON public.event_photos FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Staff can manage photos"
ON public.event_photos FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.events
        WHERE events.id = event_photos.event_id
        AND events.organizer_id = auth.uid()
    )
    OR EXISTS (
        SELECT 1 FROM public.event_roles
        WHERE event_roles.event_id = event_photos.event_id
        AND event_roles.user_id = auth.uid()
        AND event_roles.role IN ('chairman', 'coordinator', 'organizer')
    )
);

-- ============================================================
-- 6. FUNCTION: Get User's Role in Event
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_event_role(p_event_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_role TEXT;
    v_is_organizer BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN NULL;
    END IF;
    
    -- Check if user is the event organizer (automatic chairman)
    SELECT EXISTS(
        SELECT 1 FROM public.events 
        WHERE id = p_event_id AND organizer_id = v_user_id
    ) INTO v_is_organizer;
    
    IF v_is_organizer THEN
        RETURN 'chairman';
    END IF;
    
    -- Check assigned role
    SELECT role INTO v_role
    FROM public.event_roles
    WHERE event_id = p_event_id AND user_id = v_user_id AND is_active = true;
    
    IF v_role IS NOT NULL THEN
        RETURN v_role;
    END IF;
    
    -- Check if registered as participant
    IF EXISTS(
        SELECT 1 FROM public.event_applications
        WHERE event_id = p_event_id AND user_id = v_user_id AND status IN ('approved', 'checked_in')
    ) THEN
        RETURN 'participant';
    END IF;
    
    RETURN NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_role TO authenticated;

-- ============================================================
-- 7. FUNCTION: Assign Event Role
-- ============================================================

CREATE OR REPLACE FUNCTION public.assign_event_role(
    p_event_id UUID,
    p_target_user_id UUID,
    p_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role TEXT;
    v_role_hierarchy JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Define role hierarchy (higher number = more power)
    v_role_hierarchy := '{"participant": 1, "volunteer": 2, "organizer": 3, "coordinator": 4, "chairman": 5}'::jsonb;
    
    -- Get current user's role
    v_user_role := public.get_event_role(p_event_id);
    
    IF v_user_role IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'You are not part of this event');
    END IF;
    
    -- Check if user can assign this role (must have higher or equal role)
    IF (v_role_hierarchy->>v_user_role)::int < (v_role_hierarchy->>p_role)::int THEN
        RETURN jsonb_build_object('success', false, 'error', 'You cannot assign a role higher than yours');
    END IF;
    
    -- Only chairman and coordinator can assign roles
    IF v_user_role NOT IN ('chairman', 'coordinator') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only chairman and coordinators can assign roles');
    END IF;
    
    -- Check if target user has applied for the event
    IF NOT EXISTS(
        SELECT 1 FROM public.event_applications
        WHERE event_id = p_event_id AND user_id = p_target_user_id
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'User must be registered for the event first');
    END IF;
    
    -- Insert or update role
    INSERT INTO public.event_roles (event_id, user_id, role, assigned_by)
    VALUES (p_event_id, p_target_user_id, p_role, v_user_id)
    ON CONFLICT (event_id, user_id) 
    DO UPDATE SET role = p_role, assigned_by = v_user_id, updated_at = NOW();
    
    -- Notify user about role assignment
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    SELECT 
        p_target_user_id,
        'Role Assigned! 🎉',
        'You have been assigned as ' || INITCAP(p_role) || ' for event: ' || e.title,
        'event_role',
        v_user_id
    FROM public.events e WHERE e.id = p_event_id;
    
    RETURN jsonb_build_object('success', true, 'message', 'Role assigned successfully');
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_event_role TO authenticated;

-- ============================================================
-- 8. FUNCTION: Scan Entry/Attendance QR
-- ============================================================

CREATE OR REPLACE FUNCTION public.scan_event_qr(
    p_event_id UUID,
    p_entry_pass_code TEXT,
    p_scan_type TEXT DEFAULT 'entry' -- 'entry' or 'attendance'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_scanner_id UUID;
    v_scanner_role TEXT;
    v_application RECORD;
    v_attendee RECORD;
BEGIN
    v_scanner_id := auth.uid();
    
    IF v_scanner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get scanner's role
    v_scanner_role := public.get_event_role(p_event_id);
    
    -- Check if scanner has permission (volunteer+)
    IF v_scanner_role IS NULL OR v_scanner_role = 'participant' THEN
        RETURN jsonb_build_object('success', false, 'error', 'You do not have permission to scan');
    END IF;
    
    -- Find the application
    SELECT * INTO v_application
    FROM public.event_applications
    WHERE event_id = p_event_id AND entry_pass_code = p_entry_pass_code;
    
    IF v_application IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid pass code');
    END IF;
    
    IF v_application.status NOT IN ('approved', 'checked_in') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Pass not approved');
    END IF;
    
    -- Get attendee info
    SELECT id, full_name, avatar_url, job_title, company_name 
    INTO v_attendee
    FROM public.profiles WHERE id = v_application.user_id;
    
    -- Process based on scan type
    IF p_scan_type = 'entry' THEN
        IF v_application.entry_time IS NOT NULL AND v_application.exit_time IS NULL THEN
            -- Already entered, mark exit
            UPDATE public.event_applications
            SET exit_time = NOW()
            WHERE id = v_application.id;
            
            RETURN jsonb_build_object(
                'success', true,
                'action', 'exit',
                'message', 'Exit recorded',
                'attendee', jsonb_build_object(
                    'id', v_attendee.id,
                    'name', v_attendee.full_name,
                    'avatar', v_attendee.avatar_url,
                    'title', v_attendee.job_title
                )
            );
        ELSE
            -- Mark entry
            UPDATE public.event_applications
            SET entry_time = NOW(), exit_time = NULL, status = 'checked_in', checked_in_at = NOW()
            WHERE id = v_application.id;
            
            RETURN jsonb_build_object(
                'success', true,
                'action', 'entry',
                'message', 'Entry recorded',
                'attendee', jsonb_build_object(
                    'id', v_attendee.id,
                    'name', v_attendee.full_name,
                    'avatar', v_attendee.avatar_url,
                    'title', v_attendee.job_title
                )
            );
        END IF;
    ELSE
        -- Attendance scan
        IF v_application.attendance_marked_at IS NOT NULL THEN
            RETURN jsonb_build_object(
                'success', false, 
                'error', 'Attendance already marked',
                'marked_at', v_application.attendance_marked_at
            );
        END IF;
        
        UPDATE public.event_applications
        SET attendance_marked_at = NOW(), attendance_marked_by = v_scanner_id
        WHERE id = v_application.id;
        
        RETURN jsonb_build_object(
            'success', true,
            'action', 'attendance',
            'message', 'Attendance marked',
            'attendee', jsonb_build_object(
                'id', v_attendee.id,
                'name', v_attendee.full_name,
                'avatar', v_attendee.avatar_url,
                'title', v_attendee.job_title
            )
        );
    END IF;
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.scan_event_qr TO authenticated;

-- ============================================================
-- 9. FUNCTION: Get Event Attendees List (for staff)
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_event_attendees(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role TEXT;
    v_attendees JSONB;
    v_stats JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get user's role
    v_user_role := public.get_event_role(p_event_id);
    
    -- Check if user has permission (volunteer+)
    IF v_user_role IS NULL OR v_user_role = 'participant' THEN
        RETURN jsonb_build_object('success', false, 'error', 'You do not have permission to view attendees');
    END IF;
    
    -- Get attendees with their info
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'application_id', ea.id,
            'user_id', p.id,
            'name', p.full_name,
            'avatar', p.avatar_url,
            'title', p.job_title,
            'company', p.company_name,
            'status', ea.status,
            'entry_pass', ea.entry_pass_code,
            'entry_time', ea.entry_time,
            'exit_time', ea.exit_time,
            'attendance_marked', ea.attendance_marked_at IS NOT NULL,
            'applied_at', ea.applied_at,
            'role', COALESCE(er.role, 'participant')
        ) ORDER BY ea.applied_at DESC
    ), '[]') INTO v_attendees
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    LEFT JOIN public.event_roles er ON er.event_id = ea.event_id AND er.user_id = ea.user_id
    WHERE ea.event_id = p_event_id;
    
    -- Get stats
    SELECT jsonb_build_object(
        'total_registered', COUNT(*),
        'approved', COUNT(*) FILTER (WHERE status IN ('approved', 'checked_in')),
        'checked_in', COUNT(*) FILTER (WHERE entry_time IS NOT NULL),
        'attendance_marked', COUNT(*) FILTER (WHERE attendance_marked_at IS NOT NULL),
        'currently_inside', COUNT(*) FILTER (WHERE entry_time IS NOT NULL AND exit_time IS NULL)
    ) INTO v_stats
    FROM public.event_applications
    WHERE event_id = p_event_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'role', v_user_role,
        'stats', v_stats,
        'attendees', v_attendees
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_attendees TO authenticated;

-- ============================================================
-- 10. FUNCTION: Get Connections Attending Event
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_connections_at_event(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_connections JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get connections who are also attending this event
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', p.id,
            'name', p.full_name,
            'avatar', p.avatar_url,
            'title', p.job_title,
            'status', ea.status
        )
    ), '[]') INTO v_connections
    FROM public.connections c
    JOIN public.profiles p ON p.id = c.connected_user_id
    JOIN public.event_applications ea ON ea.user_id = c.connected_user_id AND ea.event_id = p_event_id
    WHERE c.user_id = v_user_id;
    
    RETURN jsonb_build_object('success', true, 'connections', v_connections);
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_connections_at_event TO authenticated;

-- ============================================================
-- SUCCESS
-- ============================================================

SELECT 'Event management system with role hierarchy created successfully!' as status;
