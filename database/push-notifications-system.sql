-- =====================================================
-- NEX AI - PUSH NOTIFICATIONS SYSTEM
-- =====================================================
-- Enables push notifications for:
-- - Event updates (time changes, cancellations)
-- - Registration confirmations
-- - Event reminders
-- - Connection requests
-- - Chat messages
-- =====================================================

-- =====================================================
-- PART 1: PUSH TOKENS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.push_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    device_type TEXT DEFAULT 'unknown', -- 'ios', 'android', 'web'
    device_name TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, token)
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON public.push_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_push_tokens_active ON public.push_tokens(is_active) WHERE is_active = true;

-- =====================================================
-- PART 2: NOTIFICATION PREFERENCES
-- =====================================================

CREATE TABLE IF NOT EXISTS public.notification_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
    
    -- Event notifications
    event_updates BOOLEAN DEFAULT true,         -- Event time/location changes
    event_reminders BOOLEAN DEFAULT true,       -- Reminders before event
    event_cancellations BOOLEAN DEFAULT true,   -- Event cancelled
    registration_updates BOOLEAN DEFAULT true,  -- Registration status changes
    
    -- Social notifications
    connection_requests BOOLEAN DEFAULT true,   -- New connection requests
    connection_accepted BOOLEAN DEFAULT true,   -- Connection accepted
    
    -- Chat notifications
    chat_messages BOOLEAN DEFAULT true,         -- New chat messages
    
    -- Reminder timing
    reminder_hours_before INTEGER DEFAULT 24,   -- Hours before event to send reminder
    
    -- Quiet hours
    quiet_hours_enabled BOOLEAN DEFAULT false,
    quiet_hours_start TIME DEFAULT '22:00',
    quiet_hours_end TIME DEFAULT '08:00',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_prefs_user ON public.notification_preferences(user_id);

-- =====================================================
-- PART 3: NOTIFICATION QUEUE (for scheduled/batch sends)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.notification_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Notification content
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    data JSONB DEFAULT '{}',
    
    -- Categorization
    notification_type TEXT NOT NULL, -- 'event_update', 'reminder', 'chat', 'connection'
    reference_id UUID,               -- ID of related event, chat, connection, etc.
    reference_type TEXT,             -- 'event', 'chat', 'connection'
    
    -- Status
    status TEXT DEFAULT 'pending',   -- 'pending', 'sent', 'failed', 'cancelled'
    scheduled_for TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sent_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_queue_status ON public.notification_queue(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_notif_queue_user ON public.notification_queue(user_id);

-- =====================================================
-- PART 4: NOTIFICATION LOG (sent notifications)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.notification_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    push_token_id UUID REFERENCES public.push_tokens(id) ON DELETE SET NULL,
    
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    data JSONB DEFAULT '{}',
    notification_type TEXT,
    
    -- Expo push receipt
    expo_ticket_id TEXT,
    expo_status TEXT,
    
    -- Tracking
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    opened_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_log_user ON public.notification_log(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_log_sent ON public.notification_log(sent_at);

-- =====================================================
-- PART 5: RLS POLICIES
-- =====================================================

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;

-- Push tokens - users can only manage their own
CREATE POLICY "push_tokens_own" ON public.push_tokens FOR ALL
    USING (user_id = auth.uid());

-- Notification preferences - users can only manage their own
CREATE POLICY "notif_prefs_own" ON public.notification_preferences FOR ALL
    USING (user_id = auth.uid());

-- Notification queue - users can view their own
CREATE POLICY "notif_queue_select" ON public.notification_queue FOR SELECT
    USING (user_id = auth.uid());

-- Notification log - users can view their own
CREATE POLICY "notif_log_select" ON public.notification_log FOR SELECT
    USING (user_id = auth.uid());

-- =====================================================
-- PART 6: HELPER FUNCTIONS
-- =====================================================

-- Register/update push token
CREATE OR REPLACE FUNCTION public.register_push_token(
    p_token TEXT,
    p_device_type TEXT DEFAULT 'unknown',
    p_device_name TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Upsert the token
    INSERT INTO public.push_tokens (user_id, token, device_type, device_name, updated_at, last_used_at)
    VALUES (v_user_id, p_token, p_device_type, p_device_name, NOW(), NOW())
    ON CONFLICT (user_id, token) 
    DO UPDATE SET 
        device_type = EXCLUDED.device_type,
        device_name = COALESCE(EXCLUDED.device_name, push_tokens.device_name),
        is_active = true,
        updated_at = NOW(),
        last_used_at = NOW();
    
    -- Create default notification preferences if not exists
    INSERT INTO public.notification_preferences (user_id)
    VALUES (v_user_id)
    ON CONFLICT (user_id) DO NOTHING;
    
    RETURN json_build_object('success', true, 'message', 'Token registered');
END;
$$;

-- Unregister push token
CREATE OR REPLACE FUNCTION public.unregister_push_token(p_token TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.push_tokens 
    SET is_active = false, updated_at = NOW()
    WHERE user_id = auth.uid() AND token = p_token;
    
    RETURN json_build_object('success', true, 'message', 'Token unregistered');
END;
$$;

-- Get user's notification preferences
CREATE OR REPLACE FUNCTION public.get_notification_preferences()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_prefs RECORD;
BEGIN
    SELECT * INTO v_prefs FROM public.notification_preferences WHERE user_id = auth.uid();
    
    IF v_prefs IS NULL THEN
        -- Create default preferences
        INSERT INTO public.notification_preferences (user_id)
        VALUES (auth.uid())
        RETURNING * INTO v_prefs;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'preferences', json_build_object(
            'event_updates', v_prefs.event_updates,
            'event_reminders', v_prefs.event_reminders,
            'event_cancellations', v_prefs.event_cancellations,
            'registration_updates', v_prefs.registration_updates,
            'connection_requests', v_prefs.connection_requests,
            'connection_accepted', v_prefs.connection_accepted,
            'chat_messages', v_prefs.chat_messages,
            'reminder_hours_before', v_prefs.reminder_hours_before,
            'quiet_hours_enabled', v_prefs.quiet_hours_enabled,
            'quiet_hours_start', v_prefs.quiet_hours_start,
            'quiet_hours_end', v_prefs.quiet_hours_end
        )
    );
END;
$$;

-- Update notification preferences
CREATE OR REPLACE FUNCTION public.update_notification_preferences(p_preferences JSONB)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO public.notification_preferences (user_id)
    VALUES (auth.uid())
    ON CONFLICT (user_id) DO UPDATE SET
        event_updates = COALESCE((p_preferences->>'event_updates')::boolean, notification_preferences.event_updates),
        event_reminders = COALESCE((p_preferences->>'event_reminders')::boolean, notification_preferences.event_reminders),
        event_cancellations = COALESCE((p_preferences->>'event_cancellations')::boolean, notification_preferences.event_cancellations),
        registration_updates = COALESCE((p_preferences->>'registration_updates')::boolean, notification_preferences.registration_updates),
        connection_requests = COALESCE((p_preferences->>'connection_requests')::boolean, notification_preferences.connection_requests),
        connection_accepted = COALESCE((p_preferences->>'connection_accepted')::boolean, notification_preferences.connection_accepted),
        chat_messages = COALESCE((p_preferences->>'chat_messages')::boolean, notification_preferences.chat_messages),
        reminder_hours_before = COALESCE((p_preferences->>'reminder_hours_before')::integer, notification_preferences.reminder_hours_before),
        quiet_hours_enabled = COALESCE((p_preferences->>'quiet_hours_enabled')::boolean, notification_preferences.quiet_hours_enabled),
        updated_at = NOW();
    
    RETURN json_build_object('success', true, 'message', 'Preferences updated');
END;
$$;

-- Queue a notification for a user
CREATE OR REPLACE FUNCTION public.queue_notification(
    p_user_id UUID,
    p_title TEXT,
    p_body TEXT,
    p_type TEXT,
    p_data JSONB DEFAULT '{}',
    p_reference_id UUID DEFAULT NULL,
    p_reference_type TEXT DEFAULT NULL,
    p_scheduled_for TIMESTAMP WITH TIME ZONE DEFAULT NOW()
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO public.notification_queue (
        user_id, title, body, notification_type, data,
        reference_id, reference_type, scheduled_for
    ) VALUES (
        p_user_id, p_title, p_body, p_type, p_data,
        p_reference_id, p_reference_type, p_scheduled_for
    )
    RETURNING id INTO v_id;
    
    RETURN v_id;
END;
$$;

-- Get active push tokens for a user
CREATE OR REPLACE FUNCTION public.get_user_push_tokens(p_user_id UUID)
RETURNS TABLE(token TEXT, device_type TEXT)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT token, device_type 
    FROM public.push_tokens 
    WHERE user_id = p_user_id AND is_active = true;
$$;

-- =====================================================
-- PART 7: GRANT PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.register_push_token(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unregister_push_token(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_notification_preferences() TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_notification_preferences(JSONB) TO authenticated;

-- =====================================================
-- DONE!
-- =====================================================

SELECT 'PUSH NOTIFICATIONS SYSTEM COMPLETE!' as status;
