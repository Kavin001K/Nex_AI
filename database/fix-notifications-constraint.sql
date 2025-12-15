-- Fix the notifications type constraint to include event_registration
-- Run this in Supabase SQL Editor

-- First, drop the existing constraint
ALTER TABLE public.notifications 
DROP CONSTRAINT IF EXISTS notifications_type_check;

-- Add the updated constraint with event_registration type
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
    'system'
));

-- Grant INSERT on notifications to authenticated users
GRANT INSERT ON public.notifications TO authenticated;

-- Create INSERT policy if not exists
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
CREATE POLICY "System can insert notifications"
    ON public.notifications FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid() OR true);  -- Allow system to insert for any user

SELECT 'Notifications type constraint updated!' as status;
