-- =====================================================
-- NEX AI - EVENT RBAC (Role-Based Access Control) SYSTEM
-- =====================================================
-- Implements strict role hierarchy:
-- 👑 Chairman  -> Full control (creator/owner)
-- 🎯 Coordinator -> Approve requests, scan, edit event
-- 📋 Organizer -> Scan tickets only
-- 🙋 Volunteer -> Scan tickets only
-- =====================================================

-- =====================================================
-- PART 1: DROP EXISTING PROBLEMATIC POLICIES
-- =====================================================

-- Drop any existing policies that might cause recursion
DROP POLICY IF EXISTS "event_roles_select" ON public.event_roles;
DROP POLICY IF EXISTS "event_roles_insert" ON public.event_roles;
DROP POLICY IF EXISTS "event_roles_update" ON public.event_roles;
DROP POLICY IF EXISTS "event_roles_delete" ON public.event_roles;
DROP POLICY IF EXISTS "event_applications_own" ON public.event_applications;
DROP POLICY IF EXISTS "event_applications_organizer" ON public.event_applications;

-- =====================================================
-- PART 2: EVENT STAFF TABLE (Replaces event_roles)
-- =====================================================

-- Drop old table if exists
DROP TABLE IF EXISTS public.event_staff CASCADE;

CREATE TABLE public.event_staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Role hierarchy: chairman > coordinator > organizer > volunteer
    role TEXT NOT NULL CHECK (role IN ('chairman', 'coordinator', 'organizer', 'volunteer')),
    
    -- Invitation status
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    
    -- Invitation details
    invited_by UUID REFERENCES public.profiles(id),
    invited_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    responded_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Each user can only have one role per event
    UNIQUE(event_id, user_id)
);

CREATE INDEX idx_event_staff_event ON public.event_staff(event_id);
CREATE INDEX idx_event_staff_user ON public.event_staff(user_id);
CREATE INDEX idx_event_staff_status ON public.event_staff(status);

-- =====================================================
-- PART 3: STAFF INVITE NOTIFICATIONS
-- =====================================================

-- Add notification type for staff invites
-- (Using existing notifications table, just adding new type)

-- =====================================================
-- PART 4: PERMISSION HELPER FUNCTIONS (No RLS recursion)
-- =====================================================

-- Check if user is chairman of an event
CREATE OR REPLACE FUNCTION public.is_event_chairman(p_event_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_staff
        WHERE event_id = p_event_id 
        AND user_id = p_user_id 
        AND role = 'chairman'
        AND status = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id AND organizer_id = p_user_id
    );
$$;

-- Check if user is coordinator or higher
CREATE OR REPLACE FUNCTION public.is_event_coordinator_or_above(p_event_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_staff
        WHERE event_id = p_event_id 
        AND user_id = p_user_id 
        AND role IN ('chairman', 'coordinator')
        AND status = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id AND organizer_id = p_user_id
    );
$$;

-- Check if user has any staff role (can scan tickets)
CREATE OR REPLACE FUNCTION public.is_event_staff_member(p_event_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_staff
        WHERE event_id = p_event_id 
        AND user_id = p_user_id 
        AND status = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id AND organizer_id = p_user_id
    );
$$;

-- Get user's role for an event
CREATE OR REPLACE FUNCTION public.get_user_event_role(p_event_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT COALESCE(
        (SELECT role FROM public.event_staff 
         WHERE event_id = p_event_id AND user_id = p_user_id AND status = 'accepted'),
        (SELECT 'chairman' FROM public.events WHERE id = p_event_id AND organizer_id = p_user_id),
        NULL
    );
$$;

-- Get user's permissions for an event (returns JSON with all permissions)
CREATE OR REPLACE FUNCTION public.get_event_permissions(p_event_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    v_role TEXT;
BEGIN
    v_role := public.get_user_event_role(p_event_id, p_user_id);
    
    IF v_role IS NULL THEN
        RETURN json_build_object(
            'has_role', false,
            'role', null,
            'can_approve_requests', false,
            'can_scan_tickets', false,
            'can_manage_staff', false,
            'can_edit_event', false,
            'can_cancel_event', false,
            'can_view_analytics', false
        );
    END IF;
    
    RETURN json_build_object(
        'has_role', true,
        'role', v_role,
        -- Chairman: All permissions
        -- Coordinator: Approve, Scan, Edit
        -- Organizer/Volunteer: Scan only
        'can_approve_requests', v_role IN ('chairman', 'coordinator'),
        'can_scan_tickets', true, -- All roles can scan
        'can_manage_staff', v_role = 'chairman',
        'can_edit_event', v_role IN ('chairman', 'coordinator'),
        'can_cancel_event', v_role = 'chairman',
        'can_view_analytics', v_role IN ('chairman', 'coordinator')
    );
END;
$$;

-- =====================================================
-- PART 5: STAFF INVITATION FUNCTIONS
-- =====================================================

-- Invite a connection to be staff
CREATE OR REPLACE FUNCTION public.invite_event_staff(
    p_event_id UUID,
    p_user_id UUID,
    p_role TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_inviter_id UUID;
    v_event RECORD;
    v_invitee RECORD;
    v_existing RECORD;
BEGIN
    v_inviter_id := auth.uid();
    
    -- Check if inviter is chairman
    IF NOT public.is_event_chairman(p_event_id, v_inviter_id) THEN
        RETURN json_build_object('success', false, 'error', 'Only the chairman can invite staff');
    END IF;
    
    -- Validate role
    IF p_role NOT IN ('coordinator', 'organizer', 'volunteer') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid role. Must be coordinator, organizer, or volunteer');
    END IF;
    
    -- Get event details
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Get invitee details
    SELECT * INTO v_invitee FROM public.profiles WHERE id = p_user_id;
    IF v_invitee IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'User not found');
    END IF;
    
    -- Check if already invited/staff
    SELECT * INTO v_existing FROM public.event_staff 
    WHERE event_id = p_event_id AND user_id = p_user_id;
    
    IF v_existing IS NOT NULL THEN
        IF v_existing.status = 'accepted' THEN
            RETURN json_build_object('success', false, 'error', 'User is already staff for this event');
        ELSIF v_existing.status = 'pending' THEN
            RETURN json_build_object('success', false, 'error', 'Invitation already pending');
        END IF;
    END IF;
    
    -- Check if user is a connection of inviter
    IF NOT EXISTS (
        SELECT 1 FROM public.connections 
        WHERE user_id = v_inviter_id AND connected_user_id = p_user_id
    ) THEN
        RETURN json_build_object('success', false, 'error', 'You can only invite your connections');
    END IF;
    
    -- Create or update invitation
    INSERT INTO public.event_staff (event_id, user_id, role, status, invited_by, invited_at)
    VALUES (p_event_id, p_user_id, p_role, 'pending', v_inviter_id, NOW())
    ON CONFLICT (event_id, user_id) 
    DO UPDATE SET 
        role = EXCLUDED.role,
        status = 'pending',
        invited_by = EXCLUDED.invited_by,
        invited_at = NOW(),
        responded_at = NULL;
    
    -- Create notification for invitee
    INSERT INTO public.notifications (
        user_id,
        type,
        title,
        message,
        data,
        is_read
    ) VALUES (
        p_user_id,
        'staff_invite',
        'Event Staff Invitation',
        'You have been invited to be a ' || p_role || ' for "' || v_event.title || '"',
        json_build_object(
            'event_id', p_event_id,
            'event_title', v_event.title,
            'role', p_role,
            'invited_by', v_inviter_id
        )::jsonb,
        false
    );
    
    -- Queue push notification
    PERFORM public.queue_notification(
        p_user_id,
        '📋 Staff Invitation',
        'You''ve been invited to be a ' || INITCAP(p_role) || ' for "' || v_event.title || '"',
        'staff_invite',
        json_build_object('event_id', p_event_id, 'role', p_role)::jsonb,
        p_event_id,
        'event'
    );
    
    RETURN json_build_object(
        'success', true, 
        'message', 'Invitation sent to ' || v_invitee.full_name
    );
END;
$$;

-- Respond to staff invitation
CREATE OR REPLACE FUNCTION public.respond_staff_invite(
    p_event_id UUID,
    p_accept BOOLEAN
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_invite RECORD;
    v_event RECORD;
BEGIN
    v_user_id := auth.uid();
    
    -- Get invitation
    SELECT * INTO v_invite FROM public.event_staff
    WHERE event_id = p_event_id AND user_id = v_user_id AND status = 'pending';
    
    IF v_invite IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'No pending invitation found');
    END IF;
    
    -- Get event
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    -- Update status
    UPDATE public.event_staff
    SET 
        status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END,
        responded_at = NOW(),
        updated_at = NOW()
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    -- Notify chairman
    IF v_invite.invited_by IS NOT NULL THEN
        INSERT INTO public.notifications (
            user_id,
            type,
            title,
            message,
            data,
            is_read
        ) VALUES (
            v_invite.invited_by,
            'staff_response',
            'Staff Invitation ' || CASE WHEN p_accept THEN 'Accepted' ELSE 'Declined' END,
            (SELECT full_name FROM public.profiles WHERE id = v_user_id) || 
            CASE WHEN p_accept THEN ' accepted' ELSE ' declined' END || 
            ' your invitation to be ' || v_invite.role || ' for "' || v_event.title || '"',
            json_build_object(
                'event_id', p_event_id,
                'user_id', v_user_id,
                'accepted', p_accept
            )::jsonb,
            false
        );
        
        -- Queue push notification to chairman
        BEGIN
            PERFORM public.queue_notification(
                v_invite.invited_by,
                CASE WHEN p_accept THEN '✅ Invitation Accepted' ELSE '❌ Invitation Declined' END,
                (SELECT full_name FROM public.profiles WHERE id = v_user_id) ||
                CASE WHEN p_accept THEN ' is now ' || v_invite.role || ' for "' || v_event.title || '"' 
                     ELSE ' declined to join "' || v_event.title || '"' END,
                'staff_response',
                json_build_object('event_id', p_event_id, 'user_id', v_user_id, 'accepted', p_accept)::jsonb,
                p_event_id,
                'event'
            );
        EXCEPTION WHEN OTHERS THEN
            -- Silently ignore if queue_notification doesn't exist
            NULL;
        END;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'message', CASE WHEN p_accept 
            THEN 'You are now a ' || v_invite.role || ' for this event!' 
            ELSE 'Invitation declined' 
        END,
        'role', CASE WHEN p_accept THEN v_invite.role ELSE NULL END
    );
END;
$$;

-- Remove staff member (chairman only)
CREATE OR REPLACE FUNCTION public.remove_event_staff(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if requester is chairman
    IF NOT public.is_event_chairman(p_event_id, auth.uid()) THEN
        RETURN json_build_object('success', false, 'error', 'Only the chairman can remove staff');
    END IF;
    
    -- Cannot remove yourself if you're the event owner
    IF p_user_id = (SELECT organizer_id FROM public.events WHERE id = p_event_id) THEN
        RETURN json_build_object('success', false, 'error', 'Cannot remove the event owner');
    END IF;
    
    DELETE FROM public.event_staff
    WHERE event_id = p_event_id AND user_id = p_user_id;
    
    RETURN json_build_object('success', true, 'message', 'Staff member removed');
END;
$$;

-- Get event staff list
CREATE OR REPLACE FUNCTION public.get_event_staff(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_staff JSON;
BEGIN
    -- Check if user has access to view staff
    IF NOT public.is_event_staff_member(p_event_id, auth.uid()) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    SELECT json_agg(staff_data ORDER BY role_order, created_at)
    INTO v_staff
    FROM (
        SELECT 
            json_build_object(
                'id', es.id,
                'user_id', es.user_id,
                'role', es.role,
                'status', es.status,
                'invited_at', es.invited_at,
                'responded_at', es.responded_at,
                'user', json_build_object(
                    'id', p.id,
                    'full_name', p.full_name,
                    'avatar_url', p.avatar_url,
                    'job_title', p.job_title
                )
            ) as staff_data,
            CASE es.role
                WHEN 'chairman' THEN 1
                WHEN 'coordinator' THEN 2
                WHEN 'organizer' THEN 3
                WHEN 'volunteer' THEN 4
            END as role_order,
            es.created_at
        FROM public.event_staff es
        JOIN public.profiles p ON p.id = es.user_id
        WHERE es.event_id = p_event_id
        
        UNION ALL
        
        -- Include event owner as chairman
        SELECT 
            json_build_object(
                'id', NULL,
                'user_id', e.organizer_id,
                'role', 'chairman',
                'status', 'accepted',
                'invited_at', e.created_at,
                'responded_at', e.created_at,
                'user', json_build_object(
                    'id', p.id,
                    'full_name', p.full_name,
                    'avatar_url', p.avatar_url,
                    'job_title', p.job_title
                ),
                'is_owner', true
            ) as staff_data,
            0 as role_order,
            e.created_at
        FROM public.events e
        JOIN public.profiles p ON p.id = e.organizer_id
        WHERE e.id = p_event_id
        AND NOT EXISTS (
            SELECT 1 FROM public.event_staff 
            WHERE event_id = p_event_id AND user_id = e.organizer_id
        )
    ) sub;
    
    RETURN json_build_object('success', true, 'staff', COALESCE(v_staff, '[]'::json));
END;
$$;

-- Get user's staff roles (for all events)
CREATE OR REPLACE FUNCTION public.get_my_staff_roles()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_roles JSON;
BEGIN
    v_user_id := auth.uid();
    
    SELECT json_agg(role_data ORDER BY start_date)
    INTO v_roles
    FROM (
        -- Staff roles
        SELECT json_build_object(
            'event_id', e.id,
            'event_title', e.title,
            'event_cover', e.cover_image_url,
            'start_date', e.start_date,
            'role', es.role,
            'status', es.status,
            'is_owner', false,
            'event_status', CASE 
                WHEN e.status = 'cancelled' THEN 'cancelled'
                WHEN NOW() > e.end_date THEN 'completed'
                WHEN NOW() >= e.start_date THEN 'ongoing'
                ELSE 'upcoming'
            END
        ) as role_data,
        e.start_date
        FROM public.event_staff es
        JOIN public.events e ON e.id = es.event_id
        WHERE es.user_id = v_user_id
        AND es.status IN ('accepted', 'pending')
        AND e.status != 'cancelled'
        
        UNION ALL
        
        -- Events I own (as chairman)
        SELECT json_build_object(
            'event_id', e.id,
            'event_title', e.title,
            'event_cover', e.cover_image_url,
            'start_date', e.start_date,
            'role', 'chairman',
            'status', 'accepted',
            'is_owner', true,
            'event_status', CASE 
                WHEN e.status = 'cancelled' THEN 'cancelled'
                WHEN NOW() > e.end_date THEN 'completed'
                WHEN NOW() >= e.start_date THEN 'ongoing'
                ELSE 'upcoming'
            END
        ) as role_data,
        e.start_date
        FROM public.events e
        WHERE e.organizer_id = v_user_id
        AND e.status != 'cancelled'
    ) sub
    WHERE (role_data->>'event_status') IN ('upcoming', 'ongoing');
    
    RETURN json_build_object(
        'success', true,
        'roles', COALESCE(v_roles, '[]'::json),
        'has_active_role', v_roles IS NOT NULL AND json_array_length(v_roles) > 0
    );
END;
$$;

-- Get pending staff invitations for current user
CREATE OR REPLACE FUNCTION public.get_pending_staff_invites()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_invites JSON;
BEGIN
    SELECT json_agg(invite_data ORDER BY invited_at DESC)
    INTO v_invites
    FROM (
        SELECT json_build_object(
            'id', es.id,
            'event_id', e.id,
            'event_title', e.title,
            'event_cover', e.cover_image_url,
            'event_date', e.start_date,
            'role', es.role,
            'invited_at', es.invited_at,
            'invited_by', json_build_object(
                'id', p.id,
                'full_name', p.full_name,
                'avatar_url', p.avatar_url
            )
        ) as invite_data,
        es.invited_at
        FROM public.event_staff es
        JOIN public.events e ON e.id = es.event_id
        LEFT JOIN public.profiles p ON p.id = es.invited_by
        WHERE es.user_id = auth.uid()
        AND es.status = 'pending'
        AND e.status != 'cancelled'
        AND e.end_date > NOW()
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'invites', COALESCE(v_invites, '[]'::json)
    );
END;
$$;

-- =====================================================
-- PART 6: UPDATE EVENT APPLICATIONS POLICIES
-- (Fix infinite recursion)
-- =====================================================

-- Enable RLS
ALTER TABLE public.event_staff ENABLE ROW LEVEL SECURITY;

-- Simple policies without recursion
CREATE POLICY "event_staff_select" ON public.event_staff FOR SELECT
    USING (
        user_id = auth.uid() -- Own records
        OR event_id IN (SELECT id FROM public.events WHERE organizer_id = auth.uid()) -- Event owner
    );

CREATE POLICY "event_staff_insert" ON public.event_staff FOR INSERT
    WITH CHECK (
        -- Only event owners can insert
        event_id IN (SELECT id FROM public.events WHERE organizer_id = auth.uid())
    );

CREATE POLICY "event_staff_update" ON public.event_staff FOR UPDATE
    USING (
        user_id = auth.uid() -- Can update own (for accepting/declining)
        OR event_id IN (SELECT id FROM public.events WHERE organizer_id = auth.uid())
    );

CREATE POLICY "event_staff_delete" ON public.event_staff FOR DELETE
    USING (
        event_id IN (SELECT id FROM public.events WHERE organizer_id = auth.uid())
    );

-- =====================================================
-- PART 7: FIX EVENT_APPLICATIONS POLICIES
-- =====================================================

-- Drop existing problematic policies
DROP POLICY IF EXISTS "applications_select" ON public.event_applications;
DROP POLICY IF EXISTS "applications_insert" ON public.event_applications;
DROP POLICY IF EXISTS "applications_update" ON public.event_applications;

-- Recreate with non-recursive checks
CREATE POLICY "applications_select" ON public.event_applications FOR SELECT
    USING (
        user_id = auth.uid() -- Own applications
        OR event_id IN (SELECT id FROM public.events WHERE organizer_id = auth.uid()) -- Event owner
    );

CREATE POLICY "applications_insert" ON public.event_applications FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "applications_update" ON public.event_applications FOR UPDATE
    USING (
        user_id = auth.uid()
        OR event_id IN (SELECT id FROM public.events WHERE organizer_id = auth.uid())
    );

-- =====================================================
-- PART 8: GRANT PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.is_event_chairman(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_event_coordinator_or_above(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_event_staff_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_event_role(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_permissions(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.invite_event_staff(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_staff_invite(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_event_staff(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_staff(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_staff_roles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_staff_invites() TO authenticated;

-- =====================================================
-- PART 9: AUTO-CREATE CHAIRMAN FOR EVENT OWNER
-- =====================================================

CREATE OR REPLACE FUNCTION public.auto_create_event_chairman()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Automatically add event creator as chairman
    INSERT INTO public.event_staff (event_id, user_id, role, status, responded_at)
    VALUES (NEW.id, NEW.organizer_id, 'chairman', 'accepted', NOW())
    ON CONFLICT (event_id, user_id) DO NOTHING;
    
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_auto_chairman ON public.events;
CREATE TRIGGER trigger_auto_chairman
    AFTER INSERT ON public.events
    FOR EACH ROW
    EXECUTE FUNCTION public.auto_create_event_chairman();

-- =====================================================
-- DONE!
-- =====================================================

SELECT 'EVENT RBAC SYSTEM COMPLETE!' as status;
