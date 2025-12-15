-- =====================================================
-- NEX AI - NOTIFICATION QUEUE SYSTEM
-- =====================================================
-- Creates the notification queue function used by
-- event cancellation and other notification triggers.
-- =====================================================

-- Drop existing function if exists
DROP FUNCTION IF EXISTS public.queue_notification(UUID, TEXT, TEXT, TEXT, JSON, UUID, TEXT);
DROP FUNCTION IF EXISTS public.queue_notification(UUID, TEXT, TEXT, TEXT, JSONB, UUID, TEXT);

-- Create notifications table if not exists
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT,
    type TEXT DEFAULT 'general',
    data JSONB,
    related_id UUID,
    related_type TEXT,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications(created_at DESC);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;

-- Create RLS policies
CREATE POLICY "Users can view their own notifications"
ON public.notifications FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications"
ON public.notifications FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE
USING (user_id = auth.uid());

-- Create the queue_notification function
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

-- Grant permissions
GRANT SELECT ON public.notifications TO authenticated;
GRANT INSERT ON public.notifications TO authenticated;
GRANT UPDATE ON public.notifications TO authenticated;
GRANT EXECUTE ON FUNCTION public.queue_notification(UUID, TEXT, TEXT, TEXT, JSON, UUID, TEXT) TO authenticated;

-- Success message
SELECT 'Notification queue system created successfully' as status;
