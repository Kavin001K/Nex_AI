-- =====================================================
-- NEX NETWORKING APP - COMPLETE DATABASE SCHEMA
-- =====================================================
-- Version: 1.0.0
-- Created: 2024-12-12
-- 
-- A professional networking platform with:
-- - Digital Business Cards
-- - QR/NFC Connection Sharing
-- - Relationship Strength Tracking
-- - In-app Chat
-- - Events & Communities
-- - Network Visualization
-- =====================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- PART 1: DROP EXISTING TABLES (Clean Start)
-- =====================================================

DROP TABLE IF EXISTS public.network_interactions CASCADE;
DROP TABLE IF EXISTS public.event_registrations CASCADE;
DROP TABLE IF EXISTS public.events CASCADE;
DROP TABLE IF EXISTS public.messages CASCADE;
DROP TABLE IF EXISTS public.chats CASCADE;
DROP TABLE IF EXISTS public.connection_tags CASCADE;
DROP TABLE IF EXISTS public.tags CASCADE;
DROP TABLE IF EXISTS public.connection_requests CASCADE;
DROP TABLE IF EXISTS public.connections CASCADE;
DROP TABLE IF EXISTS public.business_cards CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.user_settings CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- Drop old functions
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.handle_updated_at() CASCADE;

-- =====================================================
-- PART 2: CORE TABLES
-- =====================================================

-- -----------------------------------------------------
-- TABLE: profiles
-- The professional identity of each user
-- -----------------------------------------------------
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Basic Information
    email TEXT,
    phone TEXT,
    full_name TEXT NOT NULL DEFAULT '',
    username TEXT UNIQUE,
    avatar_url TEXT,
    cover_photo_url TEXT,
    
    -- Location
    city TEXT,
    state TEXT,
    country TEXT,
    location_coordinates POINT,
    
    -- Professional Identity
    professional_category TEXT CHECK (professional_category IN (
        'student', 'founder', 'employee', 'entrepreneur', 
        'investor', 'mentor', 'freelancer', 'corporate', 'other'
    )),
    headline TEXT, -- Short tagline (e.g., "Building the future of networking")
    bio TEXT,
    
    -- Current Position
    job_title TEXT,
    company_name TEXT,
    industry TEXT,
    years_of_experience INTEGER DEFAULT 0,
    
    -- Links
    linkedin_url TEXT,
    twitter_url TEXT,
    github_url TEXT,
    website_url TEXT,
    portfolio_url TEXT,
    
    -- Skills & Interests
    skills TEXT[] DEFAULT '{}',
    interests TEXT[] DEFAULT '{}',
    looking_for TEXT[] DEFAULT '{}', -- mentor, investor, cofounder, job, etc.
    
    -- Resume & Portfolio
    resume_url TEXT,
    
    -- Experience (stored as JSON array)
    experience JSONB DEFAULT '[]'::jsonb,
    -- Format: [{"title": "", "company": "", "startDate": "", "endDate": "", "current": false, "description": ""}]
    
    -- Education
    education JSONB DEFAULT '[]'::jsonb,
    -- Format: [{"degree": "", "institution": "", "year": "", "field": ""}]
    
    -- Projects
    projects JSONB DEFAULT '[]'::jsonb,
    -- Format: [{"name": "", "description": "", "url": "", "image": ""}]
    
    -- Verification & Status
    is_verified BOOLEAN DEFAULT false,
    is_premium BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    is_profile_complete BOOLEAN DEFAULT false,
    profile_completion_percentage INTEGER DEFAULT 0,
    
    -- Privacy Settings (quick access)
    is_public BOOLEAN DEFAULT true,
    show_email BOOLEAN DEFAULT false,
    show_phone BOOLEAN DEFAULT false,
    allow_messages_from TEXT DEFAULT 'connections' CHECK (allow_messages_from IN ('everyone', 'connections', 'none')),
    
    -- Stats
    connection_count INTEGER DEFAULT 0,
    event_count INTEGER DEFAULT 0,
    
    -- Auth
    auth_provider TEXT DEFAULT 'email',
    
    -- Timestamps
    last_active_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_profiles_username ON public.profiles(username);
CREATE INDEX idx_profiles_category ON public.profiles(professional_category);
CREATE INDEX idx_profiles_location ON public.profiles(city, country);
CREATE INDEX idx_profiles_skills ON public.profiles USING GIN(skills);

-- -----------------------------------------------------
-- TABLE: business_cards
-- Digital business card customization
-- -----------------------------------------------------
CREATE TABLE public.business_cards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Card Template
    template_id TEXT DEFAULT 'classic',
    
    -- Colors
    primary_color TEXT DEFAULT '#6366f1',
    secondary_color TEXT DEFAULT '#a855f7',
    text_color TEXT DEFAULT '#FFFFFF',
    background_color TEXT DEFAULT '#121212',
    
    -- What to show on card
    show_photo BOOLEAN DEFAULT true,
    show_company_logo BOOLEAN DEFAULT false,
    company_logo_url TEXT,
    show_qr_code BOOLEAN DEFAULT true,
    show_social_links BOOLEAN DEFAULT true,
    
    -- Custom fields to display
    display_fields JSONB DEFAULT '["name", "headline", "company", "email", "phone", "linkedin"]'::jsonb,
    
    -- QR Code
    qr_code_data TEXT, -- The data encoded in QR
    
    -- NFC
    nfc_tag_id TEXT,
    
    -- Stats
    scan_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- -----------------------------------------------------
-- TABLE: connections
-- Bi-directional user connections
-- -----------------------------------------------------
CREATE TABLE public.connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- The two connected users
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    connected_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Connection metadata
    connected_via TEXT DEFAULT 'qr' CHECK (connected_via IN ('qr', 'nfc', 'search', 'event', 'invite', 'mutual')),
    connected_at_event UUID, -- If connected at an event
    connected_at_location TEXT,
    
    -- Relationship
    relationship_strength INTEGER DEFAULT 50 CHECK (relationship_strength BETWEEN 0 AND 100),
    -- 0-25: Acquaintance, 26-50: Contact, 51-75: Connection, 76-100: Strong
    
    -- Notes (private to user)
    notes TEXT,
    
    -- Status
    is_favorite BOOLEAN DEFAULT false,
    is_archived BOOLEAN DEFAULT false,
    
    -- Last interaction
    last_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    interaction_count INTEGER DEFAULT 1,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    -- Ensure unique connection pair
    CONSTRAINT unique_connection UNIQUE (user_id, connected_user_id),
    -- Prevent self-connection
    CONSTRAINT no_self_connection CHECK (user_id != connected_user_id)
);

CREATE INDEX idx_connections_user ON public.connections(user_id);
CREATE INDEX idx_connections_connected ON public.connections(connected_user_id);
CREATE INDEX idx_connections_strength ON public.connections(relationship_strength DESC);

-- -----------------------------------------------------
-- TABLE: connection_requests
-- Pending connection requests
-- -----------------------------------------------------
CREATE TABLE public.connection_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Request details
    message TEXT,
    request_via TEXT DEFAULT 'search' CHECK (request_via IN ('qr', 'nfc', 'search', 'event', 'invite')),
    
    -- Status
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    responded_at TIMESTAMP WITH TIME ZONE,
    
    CONSTRAINT unique_request UNIQUE (sender_id, receiver_id),
    CONSTRAINT no_self_request CHECK (sender_id != receiver_id)
);

CREATE INDEX idx_requests_receiver ON public.connection_requests(receiver_id, status);

-- -----------------------------------------------------
-- TABLE: tags
-- User-defined tags for organizing connections
-- -----------------------------------------------------
CREATE TABLE public.tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    name TEXT NOT NULL,
    color TEXT DEFAULT '#6366f1',
    icon TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    CONSTRAINT unique_user_tag UNIQUE (user_id, name)
);

-- -----------------------------------------------------
-- TABLE: connection_tags
-- Many-to-many: connections <-> tags
-- -----------------------------------------------------
CREATE TABLE public.connection_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    connection_id UUID NOT NULL REFERENCES public.connections(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    CONSTRAINT unique_connection_tag UNIQUE (connection_id, tag_id)
);

-- -----------------------------------------------------
-- TABLE: chats
-- Conversation threads between users
-- -----------------------------------------------------
CREATE TABLE public.chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Participants (for 1-on-1 chats)
    user1_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    user2_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Last message preview
    last_message_id UUID,
    last_message_text TEXT,
    last_message_at TIMESTAMP WITH TIME ZONE,
    last_message_sender_id UUID,
    
    -- Unread counts
    user1_unread_count INTEGER DEFAULT 0,
    user2_unread_count INTEGER DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    CONSTRAINT unique_chat UNIQUE (user1_id, user2_id),
    CONSTRAINT no_self_chat CHECK (user1_id != user2_id)
);

CREATE INDEX idx_chats_user1 ON public.chats(user1_id);
CREATE INDEX idx_chats_user2 ON public.chats(user2_id);
CREATE INDEX idx_chats_last_message ON public.chats(last_message_at DESC);

-- -----------------------------------------------------
-- TABLE: messages
-- Individual chat messages
-- -----------------------------------------------------
CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Message content
    content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file', 'card', 'event', 'location')),
    
    -- Attachments
    attachment_url TEXT,
    attachment_name TEXT,
    attachment_size INTEGER,
    
    -- For shared content
    shared_card_id UUID REFERENCES public.business_cards(id),
    shared_event_id UUID,
    
    -- Status
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMP WITH TIME ZONE,
    is_edited BOOLEAN DEFAULT false,
    edited_at TIMESTAMP WITH TIME ZONE,
    is_deleted BOOLEAN DEFAULT false,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_messages_chat ON public.messages(chat_id, created_at DESC);
CREATE INDEX idx_messages_sender ON public.messages(sender_id);

-- -----------------------------------------------------
-- TABLE: events
-- Networking events
-- -----------------------------------------------------
CREATE TABLE public.events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Organizer
    organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Event details
    title TEXT NOT NULL,
    description TEXT,
    cover_image_url TEXT,
    
    -- Type & Category
    event_type TEXT DEFAULT 'in_person' CHECK (event_type IN ('in_person', 'virtual', 'hybrid')),
    category TEXT,
    tags TEXT[] DEFAULT '{}',
    
    -- Date & Time
    start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date TIMESTAMP WITH TIME ZONE,
    timezone TEXT DEFAULT 'UTC',
    
    -- Location (for in-person)
    venue_name TEXT,
    address TEXT,
    city TEXT,
    country TEXT,
    location_coordinates POINT,
    
    -- Virtual (for online)
    virtual_link TEXT,
    virtual_platform TEXT,
    
    -- Capacity
    max_attendees INTEGER,
    current_attendees INTEGER DEFAULT 0,
    
    -- Registration
    is_registration_required BOOLEAN DEFAULT true,
    registration_deadline TIMESTAMP WITH TIME ZONE,
    
    -- Privacy
    is_public BOOLEAN DEFAULT true,
    is_invite_only BOOLEAN DEFAULT false,
    
    -- Verification
    is_verified BOOLEAN DEFAULT false,
    organizer_kyc_verified BOOLEAN DEFAULT false,
    
    -- Status
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_events_organizer ON public.events(organizer_id);
CREATE INDEX idx_events_date ON public.events(start_date);
CREATE INDEX idx_events_location ON public.events(city, country);
CREATE INDEX idx_events_status ON public.events(status);

-- -----------------------------------------------------
-- TABLE: event_registrations
-- Event attendees
-- -----------------------------------------------------
CREATE TABLE public.event_registrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Registration status
    status TEXT DEFAULT 'registered' CHECK (status IN ('registered', 'checked_in', 'cancelled', 'no_show')),
    
    -- Check-in
    checked_in_at TIMESTAMP WITH TIME ZONE,
    
    -- Timestamps
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    
    CONSTRAINT unique_registration UNIQUE (event_id, user_id)
);

CREATE INDEX idx_registrations_event ON public.event_registrations(event_id);
CREATE INDEX idx_registrations_user ON public.event_registrations(user_id);

-- -----------------------------------------------------
-- TABLE: network_interactions
-- Track interactions for relationship strength
-- -----------------------------------------------------
CREATE TABLE public.network_interactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Interaction type
    interaction_type TEXT NOT NULL CHECK (interaction_type IN (
        'profile_view', 'message_sent', 'event_together', 
        'card_shared', 'card_scanned', 'connection_made'
    )),
    
    -- Context
    event_id UUID REFERENCES public.events(id),
    
    -- Timestamp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_interactions_user ON public.network_interactions(user_id, target_user_id);
CREATE INDEX idx_interactions_type ON public.network_interactions(interaction_type);

-- -----------------------------------------------------
-- TABLE: notifications
-- User notifications
-- -----------------------------------------------------
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Notification content
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'general' CHECK (type IN (
        'general', 'connection_request', 'connection_accepted',
        'message', 'event_invite', 'event_reminder', 'system'
    )),
    
    -- Related entities
    related_user_id UUID REFERENCES public.profiles(id),
    related_event_id UUID REFERENCES public.events(id),
    related_chat_id UUID REFERENCES public.chats(id),
    
    -- Action
    action_url TEXT,
    
    -- Status
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMP WITH TIME ZONE,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_notifications_user ON public.notifications(user_id, is_read);
CREATE INDEX idx_notifications_created ON public.notifications(created_at DESC);

-- -----------------------------------------------------
-- TABLE: user_settings
-- User preferences
-- -----------------------------------------------------
CREATE TABLE public.user_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Appearance
    theme TEXT DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'system')),
    
    -- Notifications
    push_notifications BOOLEAN DEFAULT true,
    email_notifications BOOLEAN DEFAULT true,
    message_notifications BOOLEAN DEFAULT true,
    event_notifications BOOLEAN DEFAULT true,
    connection_notifications BOOLEAN DEFAULT true,
    
    -- Privacy
    profile_visibility TEXT DEFAULT 'public' CHECK (profile_visibility IN ('public', 'connections', 'private')),
    show_online_status BOOLEAN DEFAULT true,
    show_last_active BOOLEAN DEFAULT true,
    
    -- Features
    haptic_feedback BOOLEAN DEFAULT true,
    sound_effects BOOLEAN DEFAULT true,
    
    -- Localization
    language TEXT DEFAULT 'en',
    timezone TEXT DEFAULT 'UTC',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- =====================================================
-- PART 3: ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PART 4: RLS POLICIES
-- =====================================================

-- PROFILES
CREATE POLICY "Public profiles are viewable by everyone"
    ON public.profiles FOR SELECT
    USING (is_public = true OR auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- BUSINESS CARDS
CREATE POLICY "Cards are viewable by everyone"
    ON public.business_cards FOR SELECT
    USING (true);

CREATE POLICY "Users can manage own card"
    ON public.business_cards FOR ALL
    USING (auth.uid() = user_id);

-- CONNECTIONS
CREATE POLICY "Users can view own connections"
    ON public.connections FOR SELECT
    USING (auth.uid() = user_id OR auth.uid() = connected_user_id);

CREATE POLICY "Users can manage own connections"
    ON public.connections FOR ALL
    USING (auth.uid() = user_id);

-- CONNECTION REQUESTS
CREATE POLICY "Users can view requests they're involved in"
    ON public.connection_requests FOR SELECT
    USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send requests"
    ON public.connection_requests FOR INSERT
    WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update requests they're involved in"
    ON public.connection_requests FOR UPDATE
    USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- TAGS
CREATE POLICY "Users can manage own tags"
    ON public.tags FOR ALL
    USING (auth.uid() = user_id);

-- CONNECTION TAGS
CREATE POLICY "Users can manage own connection tags"
    ON public.connection_tags FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.connections c
            WHERE c.id = connection_id AND c.user_id = auth.uid()
        )
    );

-- CHATS
CREATE POLICY "Users can view own chats"
    ON public.chats FOR SELECT
    USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Users can create chats"
    ON public.chats FOR INSERT
    WITH CHECK (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Users can update own chats"
    ON public.chats FOR UPDATE
    USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- MESSAGES
CREATE POLICY "Users can view messages in their chats"
    ON public.messages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.chats c
            WHERE c.id = chat_id AND (c.user1_id = auth.uid() OR c.user2_id = auth.uid())
        )
    );

CREATE POLICY "Users can send messages"
    ON public.messages FOR INSERT
    WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update own messages"
    ON public.messages FOR UPDATE
    USING (auth.uid() = sender_id);

-- EVENTS
CREATE POLICY "Published events are viewable by everyone"
    ON public.events FOR SELECT
    USING (status = 'published' AND is_public = true OR auth.uid() = organizer_id);

CREATE POLICY "Users can manage own events"
    ON public.events FOR ALL
    USING (auth.uid() = organizer_id);

-- EVENT REGISTRATIONS
CREATE POLICY "Users can view registrations"
    ON public.event_registrations FOR SELECT
    USING (
        auth.uid() = user_id OR
        EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = event_id AND e.organizer_id = auth.uid()
        )
    );

CREATE POLICY "Users can register for events"
    ON public.event_registrations FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own registration"
    ON public.event_registrations FOR UPDATE
    USING (auth.uid() = user_id);

-- NETWORK INTERACTIONS
CREATE POLICY "Users can view own interactions"
    ON public.network_interactions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can log interactions"
    ON public.network_interactions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- NOTIFICATIONS
CREATE POLICY "Users can view own notifications"
    ON public.notifications FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
    ON public.notifications FOR UPDATE
    USING (auth.uid() = user_id);

-- USER SETTINGS
CREATE POLICY "Users can manage own settings"
    ON public.user_settings FOR ALL
    USING (auth.uid() = user_id);

-- =====================================================
-- PART 5: FUNCTIONS
-- =====================================================

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Create profile
    INSERT INTO public.profiles (
        id, email, full_name, avatar_url, auth_provider
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.email, ''),
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
        COALESCE(NEW.raw_app_meta_data->>'provider', 'email')
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = NOW();
    
    -- Create business card
    INSERT INTO public.business_cards (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    -- Create settings
    INSERT INTO public.user_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    -- Welcome notification
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (NEW.id, 'Welcome to NEX! 🎉', 'Complete your profile to start networking.', 'system');
    
    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE LOG 'handle_new_user error: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Update timestamp function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Accept connection request
CREATE OR REPLACE FUNCTION public.accept_connection_request(request_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_request RECORD;
BEGIN
    -- Get the request
    SELECT * INTO v_request FROM public.connection_requests WHERE id = request_id;
    
    IF v_request IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Request not found');
    END IF;
    
    IF v_request.receiver_id != auth.uid() THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    -- Update request status
    UPDATE public.connection_requests
    SET status = 'accepted', responded_at = NOW()
    WHERE id = request_id;
    
    -- Create bi-directional connections
    INSERT INTO public.connections (user_id, connected_user_id, connected_via)
    VALUES 
        (v_request.sender_id, v_request.receiver_id, v_request.request_via),
        (v_request.receiver_id, v_request.sender_id, v_request.request_via)
    ON CONFLICT DO NOTHING;
    
    -- Update connection counts
    UPDATE public.profiles SET connection_count = connection_count + 1
    WHERE id IN (v_request.sender_id, v_request.receiver_id);
    
    -- Notify sender
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        v_request.sender_id,
        'Connection Accepted! 🤝',
        'Your connection request was accepted.',
        'connection_accepted',
        v_request.receiver_id
    );
    
    RETURN jsonb_build_object('success', true);
END;
$$;

-- Update relationship strength
CREATE OR REPLACE FUNCTION public.update_relationship_strength()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Increase strength based on interaction type
    UPDATE public.connections
    SET 
        relationship_strength = LEAST(100, relationship_strength + 
            CASE NEW.interaction_type
                WHEN 'message_sent' THEN 2
                WHEN 'event_together' THEN 10
                WHEN 'card_shared' THEN 5
                WHEN 'profile_view' THEN 1
                ELSE 1
            END
        ),
        last_interaction_at = NOW(),
        interaction_count = interaction_count + 1
    WHERE 
        (user_id = NEW.user_id AND connected_user_id = NEW.target_user_id)
        OR (user_id = NEW.target_user_id AND connected_user_id = NEW.user_id);
    
    RETURN NEW;
END;
$$;

-- =====================================================
-- PART 6: TRIGGERS
-- =====================================================

-- Create profile on signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- Update timestamps
CREATE TRIGGER on_profiles_updated
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER on_business_cards_updated
    BEFORE UPDATE ON public.business_cards
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER on_chats_updated
    BEFORE UPDATE ON public.chats
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER on_events_updated
    BEFORE UPDATE ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER on_settings_updated
    BEFORE UPDATE ON public.user_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Update relationship strength on interactions
CREATE TRIGGER on_interaction_created
    AFTER INSERT ON public.network_interactions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_relationship_strength();

-- =====================================================
-- PART 7: REALTIME
-- =====================================================

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.connections;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.connection_requests;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chats;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================================================
-- PART 8: PERMISSIONS
-- =====================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT INSERT, UPDATE ON public.profiles TO authenticated;

GRANT SELECT ON public.business_cards TO anon, authenticated;
GRANT ALL ON public.business_cards TO authenticated;

GRANT ALL ON public.connections TO authenticated;
GRANT ALL ON public.connection_requests TO authenticated;
GRANT ALL ON public.tags TO authenticated;
GRANT ALL ON public.connection_tags TO authenticated;
GRANT ALL ON public.chats TO authenticated;
GRANT ALL ON public.messages TO authenticated;

GRANT SELECT ON public.events TO anon, authenticated;
GRANT ALL ON public.events TO authenticated;
GRANT ALL ON public.event_registrations TO authenticated;

GRANT ALL ON public.network_interactions TO authenticated;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.user_settings TO authenticated;

GRANT EXECUTE ON FUNCTION public.accept_connection_request TO authenticated;

-- =====================================================
-- DONE! DATABASE READY FOR NETWORKING APP
-- =====================================================
--
-- Tables Created:
-- ✓ profiles - Professional identity
-- ✓ business_cards - Digital card customization
-- ✓ connections - User relationships
-- ✓ connection_requests - Pending requests
-- ✓ tags - Custom labels
-- ✓ connection_tags - Tag assignments
-- ✓ chats - Conversations
-- ✓ messages - Chat messages
-- ✓ events - Networking events
-- ✓ event_registrations - Attendees
-- ✓ network_interactions - Activity tracking
-- ✓ notifications - Alerts
-- ✓ user_settings - Preferences
--
-- =====================================================
