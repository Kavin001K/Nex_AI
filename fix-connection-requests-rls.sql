-- Fix connection_requests RLS policies for INSERT
-- Run this in Supabase SQL Editor

-- Allow users to insert connection requests
DROP POLICY IF EXISTS "Users can send connection requests" ON public.connection_requests;
CREATE POLICY "Users can send connection requests"
    ON public.connection_requests FOR INSERT
    TO authenticated
    WITH CHECK (sender_id = auth.uid());

-- Allow users to view their sent and received requests
DROP POLICY IF EXISTS "Users can view their connection requests" ON public.connection_requests;
CREATE POLICY "Users can view their connection requests"
    ON public.connection_requests FOR SELECT
    TO authenticated
    USING (sender_id = auth.uid() OR receiver_id = auth.uid());

-- Allow users to update (accept/reject) received requests

DROP POLICY IF EXISTS "Users can update received requests" ON public.connection_requests;
CREATE POLICY "Users can update received requests"
    ON public.connection_requests FOR UPDATE
    TO authenticated
    USING (receiver_id = auth.uid());

-- Allow users to delete their sent requests (cancel)
DROP POLICY IF EXISTS "Users can delete their requests" ON public.connection_requests;
CREATE POLICY "Users can delete their requests"
    ON public.connection_requests FOR DELETE
    TO authenticated
    USING (sender_id = auth.uid());

-- Ensure the table has RLS enabled
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;

-- Grant permissions
GRANT ALL ON public.connection_requests TO authenticated;

SELECT 'Connection requests RLS policies fixed!' as status;
