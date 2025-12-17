-- ============================================
-- Fix Cancel Event Function
-- Date: 2024-12-17
-- Issue: "column 'data' of relation 'notifications' does not exist"
-- ============================================

-- First, let's check and update the notifications table structure
-- Add the 'data' column if it doesn't exist, or use proper column names

-- Option 1: Add the missing 'data' column to notifications table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notifications' AND column_name = 'data'
    ) THEN
        ALTER TABLE notifications ADD COLUMN data JSONB DEFAULT '{}';
    END IF;
END $$;

-- ============================================
-- Drop existing function first (required for return type change)
-- ============================================
DROP FUNCTION IF EXISTS cancel_event_and_notify(UUID);

-- ============================================
-- Fixed cancel_event_and_notify function
-- ============================================
CREATE OR REPLACE FUNCTION cancel_event_and_notify(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_event_title TEXT;
    v_is_owner BOOLEAN;
    v_is_chairman BOOLEAN;
    v_attendee RECORD;
    v_notification_count INT := 0;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get event details
    SELECT title INTO v_event_title
    FROM events
    WHERE id = p_event_id;
    
    IF v_event_title IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Check if user is owner
    SELECT EXISTS(
        SELECT 1 FROM events WHERE id = p_event_id AND organizer_id = v_user_id
    ) INTO v_is_owner;
    
    -- Check if user is chairman
    SELECT EXISTS(
        SELECT 1 FROM event_roles 
        WHERE event_id = p_event_id 
          AND user_id = v_user_id 
          AND role = 'chairman'
    ) INTO v_is_chairman;
    
    -- Only owner or chairman can cancel
    IF NOT (v_is_owner OR v_is_chairman) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized to cancel this event');
    END IF;
    
    -- Update event status
    UPDATE events
    SET 
        status = 'cancelled',
        cancelled_at = NOW(),
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Notify all registered attendees
    FOR v_attendee IN 
        SELECT DISTINCT user_id 
        FROM event_applications 
        WHERE event_id = p_event_id 
          AND status IN ('approved', 'pending', 'waitlisted')
    LOOP
        -- Check if notifications table has the necessary columns
        BEGIN
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                data,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" has been cancelled.',
                jsonb_build_object('event_id', p_event_id, 'event_title', v_event_title),
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        EXCEPTION WHEN undefined_column THEN
            -- If 'data' column doesn't exist, insert without it
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" has been cancelled.',
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        END;
    END LOOP;
    
    -- Notify all staff members
    FOR v_attendee IN 
        SELECT DISTINCT user_id 
        FROM event_roles 
        WHERE event_id = p_event_id 
          AND user_id != v_user_id
    LOOP
        BEGIN
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                data,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" you were managing has been cancelled.',
                jsonb_build_object('event_id', p_event_id, 'event_title', v_event_title),
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        EXCEPTION WHEN undefined_column THEN
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" you were managing has been cancelled.',
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        END;
    END LOOP;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Event cancelled successfully',
        'notifications_sent', v_notification_count
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION cancel_event_and_notify(UUID) TO authenticated;

-- ============================================
-- Update notifications table to have proper columns
-- ============================================
DO $$
BEGIN
    -- Add 'data' column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notifications' AND column_name = 'data'
    ) THEN
        ALTER TABLE notifications ADD COLUMN data JSONB DEFAULT '{}';
    END IF;
    
    -- Add 'metadata' column as alternative if needed
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'notifications' AND column_name = 'metadata'
    ) THEN
        ALTER TABLE notifications ADD COLUMN metadata JSONB DEFAULT '{}';
    END IF;
END $$;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Cancel event function fixed successfully!';
END $$;
