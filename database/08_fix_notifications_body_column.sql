-- =====================================================
-- FIX: Add missing 'body' column to notifications table
-- =====================================================
-- Run this in Supabase SQL Editor to fix the 
-- "column 'body' of relation 'notifications' does not exist" error
-- =====================================================

-- Add the body column if it doesn't exist
ALTER TABLE public.notifications 
ADD COLUMN IF NOT EXISTS body TEXT;

-- Ensure the queue_notification function is correctly defined
DROP FUNCTION IF EXISTS public.queue_notification(UUID, TEXT, TEXT, TEXT, JSON, UUID, TEXT);
DROP FUNCTION IF EXISTS public.queue_notification(UUID, TEXT, TEXT, TEXT, JSONB, UUID, TEXT);

CREATE OR REPLACE FUNCTION public.queue_notification(
    p_user_id UUID,
    p_title TEXT,
    p_body TEXT,
    p_type TEXT DEFAULT 'general',
    p_data JSON DEFAULT NULL,
    p_related_id UUID DEFAULT NULL,
    p_related_type TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO public.notifications (
        user_id,
        title,
        body,
        type,
        data,
        related_id,
        related_type,
        is_read,
        created_at
    ) VALUES (
        p_user_id,
        p_title,
        p_body,
        p_type,
        p_data::jsonb,
        p_related_id,
        p_related_type,
        false,
        NOW()
    );
END;
$$;

-- Also add the event_cancellations type to the type constraint if needed
-- First drop any existing constraint
ALTER TABLE public.notifications 
DROP CONSTRAINT IF EXISTS notifications_type_check;

-- Add updated constraint with all notification types including event_cancellations
ALTER TABLE public.notifications 
ADD CONSTRAINT notifications_type_check 
CHECK (type IN (
    'general', 
    'connection_request', 
    'connection_accepted',
    'message', 
    'event_invite', 
    'event_reminder', 
    'event_registration',
    'event_cancellations',
    'system',
    'staff_invitation',
    'staff_response',
    'tour_welcome'
));

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.queue_notification(UUID, TEXT, TEXT, TEXT, JSON, UUID, TEXT) TO authenticated;

SELECT 'Notifications body column and types fixed successfully!' as status;
