-- ============================================================
-- FIX: Row Level Security for Connections Table
-- Run this SQL in your Supabase SQL Editor
-- ============================================================

-- Drop ALL existing connection policies (handles re-runs)
DROP POLICY IF EXISTS "Users can manage own connections" ON public.connections;
DROP POLICY IF EXISTS "Users can view own connections" ON public.connections;
DROP POLICY IF EXISTS "Users can view connections" ON public.connections;
DROP POLICY IF EXISTS "Users can insert own connections" ON public.connections;
DROP POLICY IF EXISTS "Users can update own connections" ON public.connections;
DROP POLICY IF EXISTS "Users can delete own connections" ON public.connections;

-- Create new, proper policies
-- 1. SELECT: Users can view connections where they are either user
CREATE POLICY "Users can view connections"
    ON public.connections FOR SELECT
    USING (auth.uid() = user_id OR auth.uid() = connected_user_id);

-- 2. INSERT: Users can only insert connections where they are the user_id
CREATE POLICY "Users can insert own connections"
    ON public.connections FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- 3. UPDATE: Users can update connections where they are the user_id
CREATE POLICY "Users can update own connections"
    ON public.connections FOR UPDATE
    USING (auth.uid() = user_id);

-- 4. DELETE: Users can delete connections where they are the user_id
CREATE POLICY "Users can delete own connections"
    ON public.connections FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================================
-- Create a secure function for bi-directional connections
-- This bypasses RLS since it runs with SECURITY DEFINER
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_connection(
    target_user_id UUID,
    connection_method TEXT DEFAULT 'qr'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    current_user_id UUID;
    existing_connection UUID;
    new_connection_id UUID;
    result JSONB;
BEGIN
    -- Get current user
    current_user_id := auth.uid();
    
    IF current_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    IF current_user_id = target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot connect with yourself');
    END IF;
    
    -- Check if connection already exists
    SELECT id INTO existing_connection
    FROM public.connections
    WHERE user_id = current_user_id AND connected_user_id = target_user_id;
    
    IF existing_connection IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already connected', 'connection_id', existing_connection);
    END IF;
    
    -- Create bi-directional connection
    -- First direction: current user -> target user
    INSERT INTO public.connections (user_id, connected_user_id, connected_via)
    VALUES (current_user_id, target_user_id, connection_method)
    RETURNING id INTO new_connection_id;
    
    -- Second direction: target user -> current user
    INSERT INTO public.connections (user_id, connected_user_id, connected_via)
    VALUES (target_user_id, current_user_id, connection_method);
    
    -- Update connection counts for both users
    UPDATE public.profiles
    SET connection_count = COALESCE(connection_count, 0) + 1
    WHERE id IN (current_user_id, target_user_id);
    
    -- Create notification for target user
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        target_user_id,
        'New Connection! 🤝',
        'Someone just connected with you!',
        'connection_accepted',
        current_user_id
    );
    
    RETURN jsonb_build_object(
        'success', true, 
        'connection_id', new_connection_id,
        'message', 'Connection created successfully'
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.create_connection TO authenticated;

-- ============================================================
-- Also add function to increment connection counts properly
-- ============================================================

CREATE OR REPLACE FUNCTION public.increment_connection_count(
    user_id_1 UUID,
    user_id_2 UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.profiles
    SET connection_count = COALESCE(connection_count, 0) + 1
    WHERE id IN (user_id_1, user_id_2);
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_connection_count TO authenticated;

-- ============================================================
-- Add missing columns to profiles table if they don't exist
-- ============================================================

DO $$
BEGIN
    -- Add age_range column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'age_range') THEN
        ALTER TABLE public.profiles ADD COLUMN age_range TEXT;
    END IF;
    
    -- Add gender column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'gender') THEN
        ALTER TABLE public.profiles ADD COLUMN gender TEXT;
    END IF;
    
    -- Add whatsapp column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'whatsapp') THEN
        ALTER TABLE public.profiles ADD COLUMN whatsapp TEXT;
    END IF;
    
    -- Add job_level column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'job_level') THEN
        ALTER TABLE public.profiles ADD COLUMN job_level TEXT;
    END IF;
    
    -- Add years_experience column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'years_experience') THEN
        ALTER TABLE public.profiles ADD COLUMN years_experience TEXT;
    END IF;
    
    -- Add instagram_url column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'instagram_url') THEN
        ALTER TABLE public.profiles ADD COLUMN instagram_url TEXT;
    END IF;
    
    -- Add profile_completed column if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'profile_completed') THEN
        ALTER TABLE public.profiles ADD COLUMN profile_completed BOOLEAN DEFAULT false;
    END IF;
    
END $$;

-- ============================================================
-- Add user_settings table for settings persistence
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Notifications
    push_notifications BOOLEAN DEFAULT true,
    connection_requests BOOLEAN DEFAULT true,
    messages BOOLEAN DEFAULT true,
    event_reminders BOOLEAN DEFAULT true,
    weekly_digest BOOLEAN DEFAULT false,
    
    -- Privacy
    profile_visibility TEXT DEFAULT 'connections' CHECK (profile_visibility IN ('public', 'connections', 'private')),
    show_email BOOLEAN DEFAULT true,
    show_phone BOOLEAN DEFAULT false,
    require_approval BOOLEAN DEFAULT false,
    show_online_status BOOLEAN DEFAULT true,
    
    -- Preferences
    haptic_feedback BOOLEAN DEFAULT true,
    sound_effects BOOLEAN DEFAULT true,
    dark_mode BOOLEAN DEFAULT true,
    language TEXT DEFAULT 'en',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- User settings policies (drop first to avoid duplicates)
DROP POLICY IF EXISTS "Users can view own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users can manage own settings" ON public.user_settings;

CREATE POLICY "Users can view own settings"
    ON public.user_settings FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own settings"
    ON public.user_settings FOR ALL
    USING (auth.uid() = user_id);

-- ============================================================
-- Fix RLS for Chats and Messages (Messaging Feature)
-- ============================================================

-- CHATS policies
DROP POLICY IF EXISTS "Users can view own chats" ON public.chats;
DROP POLICY IF EXISTS "Users can create chats" ON public.chats;
DROP POLICY IF EXISTS "Users can update own chats" ON public.chats;

CREATE POLICY "Users can view own chats"
    ON public.chats FOR SELECT
    USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Users can create chats"
    ON public.chats FOR INSERT
    WITH CHECK (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Users can update own chats"
    ON public.chats FOR UPDATE
    USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- MESSAGES policies
DROP POLICY IF EXISTS "Users can view messages in own chats" ON public.messages;
DROP POLICY IF EXISTS "Users can send messages" ON public.messages;
DROP POLICY IF EXISTS "Users can update own messages" ON public.messages;
DROP POLICY IF EXISTS "Users can delete own messages" ON public.messages;

CREATE POLICY "Users can view messages in own chats"
    ON public.messages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.chats
            WHERE chats.id = messages.chat_id
            AND (chats.user1_id = auth.uid() OR chats.user2_id = auth.uid())
        )
    );

CREATE POLICY "Users can send messages"
    ON public.messages FOR INSERT
    WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update own messages"
    ON public.messages FOR UPDATE
    USING (auth.uid() = sender_id);

CREATE POLICY "Users can delete own messages"
    ON public.messages FOR DELETE
    USING (auth.uid() = sender_id);

-- NOTIFICATIONS policies
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications"
    ON public.notifications FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
    ON public.notifications FOR UPDATE
    USING (auth.uid() = user_id);

-- ============================================================
-- Success message
-- ============================================================
SELECT 'RLS policies and functions updated successfully!' as status;
