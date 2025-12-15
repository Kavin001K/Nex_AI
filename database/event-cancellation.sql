-- =====================================================
-- EVENT CANCELLATION & NOTIFICAITON LOGIC
-- =====================================================

-- Add cancelled_at column if it doesn't exist
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE;

-- Drop existing function to recreate
DROP FUNCTION IF EXISTS public.cancel_event_and_notify(UUID);

CREATE OR REPLACE FUNCTION public.cancel_event_and_notify(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_event_title TEXT;
    v_attendee RECORD;
    v_organizer_id UUID;
    v_current_user UUID;
BEGIN
    v_current_user := auth.uid();

    -- Get event details and check permissions (optional explicit check)
    SELECT title, organizer_id INTO v_event_title, v_organizer_id
    FROM public.events
    WHERE id = p_event_id;

    IF v_event_title IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;

    -- Check if user is organizer or has explicit permission (via event_roles could be added here)
    -- For now, we assume if they can call this, they are authorized, or we rely on the UPDATE below to fail if RLS prevents it.
    -- However, SECURITY DEFINER bypasses RLS on the table access inside the function, so we MUST check permissions.
    
    -- Check if user is organizer
    IF v_organizer_id != v_current_user THEN
         -- Check if user has 'chairman' or 'coordinator' role with 'can_cancel_event' permission
         IF NOT EXISTS (
            SELECT 1 FROM public.event_roles er
            JOIN public.event_params ep ON er.role = ep.role
            WHERE er.event_id = p_event_id 
            AND er.user_id = v_current_user
            AND ep.can_cancel_event = true
         ) THEN
            RETURN json_build_object('success', false, 'error', 'Permission denied');
         END IF;
    END IF;

    -- Update event status
    UPDATE public.events 
    SET status = 'cancelled', cancelled_at = NOW()
    WHERE id = p_event_id;

    -- Notify Approved Attendees
    FOR v_attendee IN 
        SELECT user_id FROM public.event_applications 
        WHERE event_id = p_event_id AND status = 'approved'
    LOOP
        PERFORM public.queue_notification(
            v_attendee.user_id,
            'Event Cancelled: ' || v_event_title,
            'We regret to inform you that ' || v_event_title || ' has been cancelled. Please check the app for details.',
            'event_cancellations',
            json_build_object('eventId', p_event_id),
            p_event_id,
            'event'
        );
    END LOOP;

    -- Notify Staff (Optional)
    FOR v_attendee IN
        SELECT user_id FROM public.event_roles
        WHERE event_id = p_event_id AND user_id != v_current_user
    LOOP
        PERFORM public.queue_notification(
            v_attendee.user_id,
            'Event Cancelled: ' || v_event_title,
            'The event ' || v_event_title || ' has been cancelled by the organizer.',
            'event_cancellations',
            json_build_object('eventId', p_event_id),
            p_event_id,
            'event'
        );
    END LOOP;

    RETURN json_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_event_and_notify(UUID) TO authenticated;

SELECT 'Event cancellation function created successfully' as status;
