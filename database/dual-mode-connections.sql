-- =====================================================
-- NEX AI - DUAL-MODE CONNECTION SYSTEM
-- =====================================================
-- Supports both "Request" mode (pending approval) and
-- "Instant Connect" mode (QR/NFC - immediate approval)
-- =====================================================

-- PART 1: Ensure connections table has proper columns
-- =====================================================

ALTER TABLE public.connections 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'accepted' CHECK (status IN ('pending', 'accepted', 'blocked'));

ALTER TABLE public.connections 
ADD COLUMN IF NOT EXISTS connected_via TEXT DEFAULT 'profile';

ALTER TABLE public.connections 
ADD COLUMN IF NOT EXISTS responded_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.connections 
ADD COLUMN IF NOT EXISTS relationship_strength INTEGER DEFAULT 50;

ALTER TABLE public.connections 
ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT false;

ALTER TABLE public.connections 
ADD COLUMN IF NOT EXISTS notes TEXT;

-- PART 2: Connection requests table for pending connections
-- =====================================================

CREATE TABLE IF NOT EXISTS public.connection_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
    request_via TEXT DEFAULT 'search',
    message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    responded_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(sender_id, receiver_id)
);

-- Enable RLS
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first
DROP POLICY IF EXISTS "Users can view their requests" ON public.connection_requests;
DROP POLICY IF EXISTS "Users can send requests" ON public.connection_requests;
DROP POLICY IF EXISTS "Users can update their requests" ON public.connection_requests;
DROP POLICY IF EXISTS "Users can delete their requests" ON public.connection_requests;

-- Create policies
CREATE POLICY "Users can view their requests" ON public.connection_requests
    FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send requests" ON public.connection_requests
    FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update their requests" ON public.connection_requests
    FOR UPDATE USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can delete their requests" ON public.connection_requests
    FOR DELETE USING (auth.uid() = sender_id);

-- PART 3: Instant Connect Function (QR/NFC)
-- =====================================================

CREATE OR REPLACE FUNCTION public.instant_connect(
    target_user_id UUID,
    connection_method TEXT DEFAULT 'qr'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_existing RECORD;
BEGIN
    -- Validate input
    IF v_current_user IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    IF v_current_user = target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot connect with yourself');
    END IF;

    -- Check if already connected
    SELECT id INTO v_existing
    FROM public.connections
    WHERE (user_id = v_current_user AND connected_user_id = target_user_id)
       OR (user_id = target_user_id AND connected_user_id = v_current_user)
    LIMIT 1;

    IF v_existing IS NOT NULL THEN
        RETURN jsonb_build_object('success', true, 'already_connected', true, 'message', 'Already connected');
    END IF;

    -- Create bidirectional connection (instant approval)
    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (v_current_user, target_user_id, 'accepted', connection_method)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (target_user_id, v_current_user, 'accepted', connection_method)
    ON CONFLICT DO NOTHING;

    -- Clear any pending requests between them
    DELETE FROM public.connection_requests
    WHERE (sender_id = v_current_user AND receiver_id = target_user_id)
       OR (sender_id = target_user_id AND receiver_id = v_current_user);

    -- Update connection counts
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = v_current_user;
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = target_user_id;

    -- Create notification for target user
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        target_user_id,
        'New Connection! 🤝',
        'Someone just connected with you via ' || connection_method,
        'connection_accepted',
        v_current_user
    );

    RETURN jsonb_build_object('success', true, 'already_connected', false, 'message', 'Connected successfully');
END;
$$;

GRANT EXECUTE ON FUNCTION public.instant_connect(UUID, TEXT) TO authenticated;

-- PART 4: Send Connection Request Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.send_connection_request(
    target_user_id UUID,
    request_method TEXT DEFAULT 'search',
    request_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_existing_connection RECORD;
    v_existing_request RECORD;
BEGIN
    -- Validate
    IF v_current_user IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    IF v_current_user = target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot connect with yourself');
    END IF;

    -- Check if already connected
    SELECT id INTO v_existing_connection
    FROM public.connections
    WHERE ((user_id = v_current_user AND connected_user_id = target_user_id)
       OR (user_id = target_user_id AND connected_user_id = v_current_user))
    AND status = 'accepted'
    LIMIT 1;

    IF v_existing_connection IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already connected');
    END IF;

    -- Check for existing pending request
    SELECT id, sender_id INTO v_existing_request
    FROM public.connection_requests
    WHERE ((sender_id = v_current_user AND receiver_id = target_user_id)
       OR (sender_id = target_user_id AND receiver_id = v_current_user))
    AND status = 'pending'
    LIMIT 1;

    IF v_existing_request IS NOT NULL THEN
        IF v_existing_request.sender_id = v_current_user THEN
            RETURN jsonb_build_object('success', false, 'error', 'Request already sent');
        ELSE
            -- They sent us a request, auto-accept it
            PERFORM public.accept_connection_request(target_user_id);
            RETURN jsonb_build_object('success', true, 'auto_accepted', true, 'message', 'Request accepted automatically');
        END IF;
    END IF;

    -- Create new request
    INSERT INTO public.connection_requests (sender_id, receiver_id, request_via, message)
    VALUES (v_current_user, target_user_id, request_method, request_message);

    -- Notify the target user
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        target_user_id,
        'New Connection Request 🔔',
        'Someone wants to connect with you!',
        'connection_request',
        v_current_user
    );

    RETURN jsonb_build_object('success', true, 'message', 'Request sent');
END;
$$;

GRANT EXECUTE ON FUNCTION public.send_connection_request(UUID, TEXT, TEXT) TO authenticated;

-- PART 5: Accept Connection Request Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.accept_connection_request(
    requester_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_request RECORD;
BEGIN
    -- Find pending request
    SELECT * INTO v_request
    FROM public.connection_requests
    WHERE sender_id = requester_id
    AND receiver_id = v_current_user
    AND status = 'pending';

    IF v_request IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Request not found');
    END IF;

    -- Update request status
    UPDATE public.connection_requests
    SET status = 'accepted', responded_at = NOW()
    WHERE id = v_request.id;

    -- Create bidirectional connection
    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (v_current_user, requester_id, 'accepted', v_request.request_via)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (requester_id, v_current_user, 'accepted', v_request.request_via)
    ON CONFLICT DO NOTHING;

    -- Update counts
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = v_current_user;
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = requester_id;

    -- Notify requester
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        requester_id,
        'Connection Accepted! 🎉',
        'Your connection request was accepted!',
        'connection_accepted',
        v_current_user
    );

    RETURN jsonb_build_object('success', true, 'message', 'Connection accepted');
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_connection_request(UUID) TO authenticated;

-- PART 6: Disconnect Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.disconnect_user(
    target_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_deleted INTEGER;
BEGIN
    -- Delete both directions
    DELETE FROM public.connections
    WHERE (user_id = v_current_user AND connected_user_id = target_user_id)
       OR (user_id = target_user_id AND connected_user_id = v_current_user);

    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    IF v_deleted > 0 THEN
        -- Update counts
        UPDATE public.profiles SET connection_count = GREATEST(COALESCE(connection_count, 0) - 1, 0) WHERE id = v_current_user;
        UPDATE public.profiles SET connection_count = GREATEST(COALESCE(connection_count, 0) - 1, 0) WHERE id = target_user_id;

        -- Clear any pending requests too
        DELETE FROM public.connection_requests
        WHERE (sender_id = v_current_user AND receiver_id = target_user_id)
           OR (sender_id = target_user_id AND receiver_id = v_current_user);
    END IF;

    RETURN jsonb_build_object('success', true, 'removed', v_deleted > 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.disconnect_user(UUID) TO authenticated;

-- PART 7: Get Connection Status Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_connection_status(
    target_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_connection RECORD;
    v_request RECORD;
BEGIN
    -- Check for accepted connection
    SELECT id, status, connected_via, created_at INTO v_connection
    FROM public.connections
    WHERE user_id = v_current_user
    AND connected_user_id = target_user_id
    AND status = 'accepted'
    LIMIT 1;

    IF v_connection IS NOT NULL THEN
        RETURN jsonb_build_object(
            'status', 'connected',
            'connection_id', v_connection.id,
            'connected_via', v_connection.connected_via,
            'connected_at', v_connection.created_at
        );
    END IF;

    -- Check for pending request sent by me
    SELECT id INTO v_request
    FROM public.connection_requests
    WHERE sender_id = v_current_user
    AND receiver_id = target_user_id
    AND status = 'pending';

    IF v_request IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'pending_sent', 'request_id', v_request.id);
    END IF;

    -- Check for pending request received
    SELECT id INTO v_request
    FROM public.connection_requests
    WHERE sender_id = target_user_id
    AND receiver_id = v_current_user
    AND status = 'pending';

    IF v_request IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'pending_received', 'request_id', v_request.id);
    END IF;

    -- Not connected
    RETURN jsonb_build_object('status', 'not_connected');
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_connection_status(UUID) TO authenticated;

-- Success message
SELECT 'Dual-mode connection system created successfully' as status;
