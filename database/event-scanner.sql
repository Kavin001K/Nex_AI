-- =====================================================
-- NEX AI - EVENT SCANNER FUNCTION
-- =====================================================
-- Creates the scan_event_qr function for event entry/exit scanning
-- =====================================================

-- Drop existing function if exists
DROP FUNCTION IF EXISTS public.scan_event_qr(UUID, TEXT, TEXT);

-- Create the scan function
CREATE OR REPLACE FUNCTION public.scan_event_qr(
    p_event_id UUID,
    p_entry_pass_code TEXT,
    p_scan_type TEXT DEFAULT 'entry'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_application RECORD;
    v_attendee RECORD;
    v_result JSONB;
BEGIN
    -- Find the application by entry pass code
    SELECT 
        ea.id as app_id,
        ea.user_id,
        ea.status,
        ea.checked_in_at,
        ea.checked_out_at,
        p.full_name,
        p.avatar_url,
        p.job_title
    INTO v_application
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id
    AND ea.entry_pass_code = p_entry_pass_code;

    -- Check if pass found
    IF v_application IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Invalid Entry Pass',
            'error', 'This pass code is not valid for this event'
        );
    END IF;

    -- Check if approved
    IF v_application.status != 'approved' THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Not Approved',
            'error', 'This registration has not been approved yet'
        );
    END IF;

    -- Handle different scan types
    IF p_scan_type = 'entry' THEN
        -- Check if already checked in
        IF v_application.checked_in_at IS NOT NULL THEN
            RETURN jsonb_build_object(
                'success', false,
                'message', 'Already Checked In',
                'error', 'This attendee has already entered',
                'attendee', jsonb_build_object(
                    'id', v_application.user_id,
                    'name', v_application.full_name,
                    'avatar', v_application.avatar_url,
                    'title', v_application.job_title
                )
            );
        END IF;

        -- Mark as checked in
        UPDATE public.event_applications
        SET checked_in_at = NOW()
        WHERE id = v_application.app_id;

        RETURN jsonb_build_object(
            'success', true,
            'action', 'entry',
            'message', 'Entry Confirmed',
            'attendee', jsonb_build_object(
                'id', v_application.user_id,
                'name', v_application.full_name,
                'avatar', v_application.avatar_url,
                'title', v_application.job_title
            )
        );

    ELSIF p_scan_type = 'exit' THEN
        -- Check if checked in first
        IF v_application.checked_in_at IS NULL THEN
            RETURN jsonb_build_object(
                'success', false,
                'message', 'Not Checked In',
                'error', 'This attendee has not checked in yet'
            );
        END IF;

        -- Mark as checked out
        UPDATE public.event_applications
        SET checked_out_at = NOW()
        WHERE id = v_application.app_id;

        RETURN jsonb_build_object(
            'success', true,
            'action', 'exit',
            'message', 'Exit Recorded',
            'attendee', jsonb_build_object(
                'id', v_application.user_id,
                'name', v_application.full_name,
                'avatar', v_application.avatar_url,
                'title', v_application.job_title
            )
        );

    ELSIF p_scan_type = 'attendance' THEN
        -- Just mark attendance (update checked_in if not already)
        IF v_application.checked_in_at IS NULL THEN
            UPDATE public.event_applications
            SET checked_in_at = NOW()
            WHERE id = v_application.app_id;
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'action', 'attendance',
            'message', 'Attendance Marked',
            'attendee', jsonb_build_object(
                'id', v_application.user_id,
                'name', v_application.full_name,
                'avatar', v_application.avatar_url,
                'title', v_application.job_title
            )
        );
    ELSE
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Invalid Scan Type',
            'error', 'Unknown scan type: ' || p_scan_type
        );
    END IF;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.scan_event_qr(UUID, TEXT, TEXT) TO authenticated;

-- Ensure checked_in_at and checked_out_at columns exist
ALTER TABLE public.event_applications ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.event_applications ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMP WITH TIME ZONE;

-- Success message
SELECT 'Event scanner function created successfully' as status;
