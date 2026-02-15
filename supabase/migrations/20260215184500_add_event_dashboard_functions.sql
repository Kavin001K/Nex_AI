-- Create get_event_permissions RPC
CREATE OR REPLACE FUNCTION public.get_event_permissions(p_event_id UUID)
RETURNS JSON AS $$
DECLARE
    v_role TEXT;
    v_organizer_id UUID;
    v_permissions JSON;
BEGIN
    -- Check if user is organizer
    SELECT organizer_id INTO v_organizer_id FROM public.events WHERE id = p_event_id;
    
    IF v_organizer_id = auth.uid() THEN
        v_role := 'organizer';
    ELSE
        -- Check event_roles
        SELECT role INTO v_role FROM public.event_roles 
        WHERE event_id = p_event_id AND user_id = auth.uid();
    END IF;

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

    -- Define permissions based on role
    RETURN json_build_object(
        'has_role', true,
        'role', v_role,
        'can_approve_requests', v_role IN ('organizer', 'chairman', 'coordinator'),
        'can_scan_tickets', v_role IN ('organizer', 'chairman', 'coordinator', 'volunteer', 'speaker'),
        'can_manage_staff', v_role IN ('organizer', 'chairman'),
        'can_edit_event', v_role IN ('organizer', 'chairman', 'coordinator'),
        'can_cancel_event', v_role IN ('organizer', 'chairman'),
        'can_view_analytics', v_role IN ('organizer', 'chairman', 'coordinator')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create get_event_staff RPC
CREATE OR REPLACE FUNCTION public.get_event_staff(p_event_id UUID)
RETURNS JSON AS $$
DECLARE
    v_staff JSON;
BEGIN
    SELECT json_agg(t) INTO v_staff
    FROM (
        SELECT 
            r.id, 
            r.role, 
            p.id as user_id, 
            p.full_name, 
            p.avatar_url, 
            p.job_title
        FROM public.event_roles r
        JOIN public.profiles p ON r.user_id = p.id
        WHERE r.event_id = p_event_id
        ORDER BY 
            CASE r.role 
                WHEN 'organizer' THEN 1 
                WHEN 'chairman' THEN 2 
                WHEN 'coordinator' THEN 3 
                ELSE 4 
            END
    ) t;

    RETURN json_build_object('success', true, 'staff', COALESCE(v_staff, '[]'::json));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create cancel_event_and_notify RPC
CREATE OR REPLACE FUNCTION public.cancel_event_and_notify(p_event_id UUID)
RETURNS JSON AS $$
DECLARE
    v_event_title TEXT;
BEGIN
    -- Check permissions (must be organizer or chairman)
    IF NOT EXISTS (
        SELECT 1 FROM public.events WHERE id = p_event_id AND organizer_id = auth.uid()
    ) AND NOT EXISTS (
        SELECT 1 FROM public.event_roles WHERE event_id = p_event_id AND user_id = auth.uid() AND role IN ('organizer', 'chairman')
    ) THEN
        RETURN json_build_object('success', false, 'error', 'Permission denied');
    END IF;

    UPDATE public.events 
    SET status = 'cancelled' 
    WHERE id = p_event_id 
    RETURNING title INTO v_event_title;

    -- Here we would ideally insert notifications for all attendees
    -- For now, just return success

    RETURN json_build_object('success', true, 'message', 'Event cancelled successfully');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
