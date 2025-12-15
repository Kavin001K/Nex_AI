-- =====================================================
-- OPTIMIZATION: Indexes for Connection System
-- =====================================================

-- 1. Indexes for Connections Table
-- Used heavily in: get_connection_status_bidirectional, listing connections
CREATE INDEX IF NOT EXISTS idx_connections_user_id ON public.connections(user_id);
CREATE INDEX IF NOT EXISTS idx_connections_connected_user_id ON public.connections(connected_user_id);
CREATE INDEX IF NOT EXISTS idx_connections_status ON public.connections(status);

-- Composite index for the bidirectional check pattern might be even faster
CREATE INDEX IF NOT EXISTS idx_connections_bidirectional ON public.connections(user_id, connected_user_id);

-- 2. Indexes for Connection Requests Table
-- Used heavily in: checking pending requests, listing notifications
CREATE INDEX IF NOT EXISTS idx_requests_sender_id ON public.connection_requests(sender_id);
CREATE INDEX IF NOT EXISTS idx_requests_receiver_id ON public.connection_requests(receiver_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON public.connection_requests(status);

-- Composite index for finding specific request between two users
CREATE INDEX IF NOT EXISTS idx_requests_lookup ON public.connection_requests(sender_id, receiver_id);

-- Success message
SELECT 'Indexes created for connection optimization' as status;
