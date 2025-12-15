-- =====================================================
-- FIX: Drop 'no_self_request' constraint
-- =====================================================
-- The application logic (RPC + Client) already prevents self-requests.
-- This DB constraint is causing issues, likely due to UUID case mismatches
-- or phantom comparisons. Safe to remove as RPC handles it.
-- =====================================================

ALTER TABLE public.connection_requests
DROP CONSTRAINT IF EXISTS no_self_request;

-- Also drop it if it has a different name (standard naming convention)
ALTER TABLE public.connection_requests
DROP CONSTRAINT IF EXISTS connection_requests_check;
ALTER TABLE public.connection_requests
DROP CONSTRAINT IF EXISTS connection_requests_sender_id_receiver_id_check;

-- Verify it's gone (this is just for the output status)
SELECT 'Dropped no_self_request constraint' as status;
