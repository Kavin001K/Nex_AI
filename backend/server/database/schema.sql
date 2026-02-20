-- =====================================================
-- NEX AI - MASTER DATABASE SCHEMA (v3.0)
-- =====================================================
-- Date: 2026-02-15
-- Description: Consolidated schema including Core Identity, Networking, 
-- Intelligence Domains, Portfolio System, and Storage.
-- =====================================================

-- 1. SETUP & EXTENSIONS
-- =====================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector";

SET timezone = 'UTC';

-- 2. TABLES
-- =====================================================

-- PROFILES
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE,
    full_name TEXT NOT NULL DEFAULT '',
    email TEXT,
    phone TEXT,
    
    -- Images & Media
    avatar_url TEXT,
    cover_photo_url TEXT,
    banner_url TEXT,
    resume_url TEXT,
    
    -- Professional Info
    professional_category TEXT,
    job_title TEXT,
    company_name TEXT,
    industry TEXT,
    years_of_experience INTEGER DEFAULT 0,
    headline TEXT,
    bio TEXT,
    
    -- Skills & Interests
    skills TEXT[] DEFAULT '{}',
    interests TEXT[] DEFAULT '{}',
    looking_for TEXT[] DEFAULT '{}', 
    
    -- Location
    city TEXT,
    country TEXT,
    location_coordinates POINT,
    
    -- Social Links
    linkedin_url TEXT,
    twitter_url TEXT,
    github_url TEXT,
    website_url TEXT,
    portfolio_url TEXT,
    instagram_url TEXT,
    
    -- Structured Data (Legacy/Backup)
    experience JSONB DEFAULT '[]'::jsonb, 
    education JSONB DEFAULT '[]'::jsonb,  
    projects JSONB DEFAULT '[]'::jsonb,   
    onboarding_data JSONB DEFAULT '{}'::jsonb, 
    
    -- Onboarding State
    onboarding_step INTEGER DEFAULT 1,
    primary_field TEXT,         
    experience_level TEXT,      
    working_goal TEXT,          

    -- Intelligence Domains (AI Configuration)
    intelligence_identity JSONB DEFAULT '{}'::jsonb,
    intelligence_brand JSONB DEFAULT '{}'::jsonb,
    intelligence_purpose JSONB DEFAULT '{}'::jsonb,
    intelligence_design JSONB DEFAULT '{}'::jsonb,
    intelligence_functional JSONB DEFAULT '{}'::jsonb,
    intelligence_domain JSONB DEFAULT '{}'::jsonb,
    intelligence_advanced JSONB DEFAULT '{}'::jsonb,
    intelligence_automation JSONB DEFAULT '{}'::jsonb,

    -- System & Status
    embedding vector(1536),
    is_verified BOOLEAN DEFAULT false,
    is_premium BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    is_profile_complete BOOLEAN DEFAULT false,
    is_public BOOLEAN DEFAULT true,
    auth_provider TEXT DEFAULT 'email',
    
    -- Metrics
    connection_count INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    
    last_active_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- INDEXES
CREATE INDEX idx_profiles_username ON public.profiles(username);
CREATE INDEX idx_profiles_location ON public.profiles(city, country);
CREATE INDEX idx_profiles_search ON public.profiles USING GIN(to_tsvector('english', full_name || ' ' || headline || ' ' || COALESCE(bio, '')));
CREATE INDEX idx_profiles_skills ON public.profiles USING GIN(skills);

-- BUSINESS CARDS
CREATE TABLE public.business_cards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    template_id TEXT DEFAULT 'classic', 
    vibe TEXT,                          
    energy_level TEXT,                  
    primary_color TEXT DEFAULT '#6366f1',
    secondary_color TEXT DEFAULT '#a855f7',
    background_color TEXT DEFAULT '#121212',
    font_style TEXT DEFAULT 'sans',
    show_photo BOOLEAN DEFAULT true,
    show_logo BOOLEAN DEFAULT false,
    show_qrcode BOOLEAN DEFAULT true,
    qr_code_data TEXT,  
    nfc_tag_id TEXT,    
    scan_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- CONNECTIONS
CREATE TABLE public.connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    connected_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    connected_via TEXT DEFAULT 'qr',
    status TEXT DEFAULT 'accepted' CHECK (status IN ('pending', 'accepted', 'blocked')),
    notes TEXT,
    relationship_strength INTEGER DEFAULT 50, 
    last_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, connected_user_id),
    CHECK (user_id != connected_user_id)
);
CREATE INDEX idx_connections_status ON public.connections(status);

-- CONNECTION REQUESTS
CREATE TABLE public.connection_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending',
    message TEXT,
    request_via TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(sender_id, receiver_id)
);

-- AI MATCHES
CREATE TABLE public.ai_matches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    matched_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    score FLOAT NOT NULL, 
    match_reason TEXT,    
    status TEXT DEFAULT 'suggested',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- CHATS
CREATE TABLE public.chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user1_id UUID NOT NULL REFERENCES public.profiles(id),
    user2_id UUID NOT NULL REFERENCES public.profiles(id),
    last_message_text TEXT,
    last_message_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user1_id, user2_id)
);

-- MESSAGES
CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id),
    content TEXT NOT NULL,
    type TEXT DEFAULT 'text',
    media_url TEXT,
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- EVENTS
CREATE TABLE public.events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organizer_id UUID NOT NULL REFERENCES public.profiles(id),
    title TEXT NOT NULL,
    description TEXT,
    cover_image_url TEXT,
    start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date TIMESTAMP WITH TIME ZONE,
    location_name TEXT,
    city TEXT,
    is_virtual BOOLEAN DEFAULT false,
    virtual_link TEXT,
    max_attendees INTEGER,
    status TEXT DEFAULT 'published', 
    is_public BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- EVENT REGISTRATIONS
CREATE TABLE public.event_registrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'going',
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(event_id, user_id)
);

-- EVENT APPLICATIONS
CREATE TABLE public.event_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending',
    payment_status TEXT DEFAULT 'pending',
    entry_pass_code TEXT,
    answers JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(event_id, user_id)
);


-- SETTINGS
CREATE TABLE public.user_settings (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    push_enabled BOOLEAN DEFAULT true,
    email_enabled BOOLEAN DEFAULT true,
    ai_permissions JSONB DEFAULT '{}'::jsonb,
    profile_visibility TEXT DEFAULT 'public',
    theme TEXT DEFAULT 'system',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- NOTIFICATIONS
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL, 
    data JSONB DEFAULT '{}'::jsonb,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- DEVICES
CREATE TABLE public.user_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    device_type TEXT,
    device_name TEXT,
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, token)
);

-- PORTFOLIO / WORKS
CREATE TABLE public.portfolio_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    project_url TEXT,
    technologies TEXT[],
    category TEXT,
    
    -- Extended Fields
    content_type TEXT DEFAULT 'project',
    link_url TEXT,
    link_title TEXT,
    additional_images TEXT[],
    tags TEXT[],
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.work_experiences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    role TEXT NOT NULL,
    duration TEXT,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.educations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    degree TEXT NOT NULL,
    institution TEXT NOT NULL,
    year TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price TEXT,
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.testimonials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    client_name TEXT NOT NULL,
    testimonial_text TEXT NOT NULL,
    client_image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. ROW LEVEL SECURITY (RLS)
-- =====================================================

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.educations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Public Profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Owner All" ON public.profiles FOR ALL USING (auth.uid() = id);

-- Cards
CREATE POLICY "Public Cards" ON public.business_cards FOR SELECT USING (true);
CREATE POLICY "Owner Card" ON public.business_cards FOR ALL USING (auth.uid() = user_id);

-- Connections
CREATE POLICY "My Connections" ON public.connections FOR SELECT 
USING (auth.uid() = user_id OR auth.uid() = connected_user_id);
CREATE POLICY "Manage Connections" ON public.connections FOR ALL USING (auth.uid() = user_id);

-- Requests
CREATE POLICY "My Requests" ON public.connection_requests FOR SELECT 
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
CREATE POLICY "Send Request" ON public.connection_requests FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "Update Request" ON public.connection_requests FOR UPDATE USING (auth.uid() = receiver_id OR auth.uid() = sender_id);

-- Chats & Messages
CREATE POLICY "My Chats" ON public.chats FOR ALL USING (auth.uid() = user1_id OR auth.uid() = user2_id);
CREATE POLICY "Chat Access" ON public.messages FOR ALL
USING (EXISTS (SELECT 1 FROM public.chats c WHERE c.id = chat_id AND (c.user1_id = auth.uid() OR c.user2_id = auth.uid())));

-- Specialized Portfolio Tables (Allow generic public read, owner write)
CREATE POLICY "Public Portfolio" ON public.portfolio_projects FOR SELECT USING (true);
CREATE POLICY "Owner Portfolio" ON public.portfolio_projects FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Public Work" ON public.work_experiences FOR SELECT USING (true);
CREATE POLICY "Owner Work" ON public.work_experiences FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Public Edu" ON public.educations FOR SELECT USING (true);
CREATE POLICY "Owner Edu" ON public.educations FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Public Services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Owner Services" ON public.services FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Public Testimonials" ON public.testimonials FOR SELECT USING (true);
CREATE POLICY "Owner Testimonials" ON public.testimonials FOR ALL USING (auth.uid() = user_id);

-- System Tables
CREATE POLICY "Owner Device" ON public.user_devices FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Owner Settings" ON public.user_settings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Owner Notifications" ON public.notifications FOR ALL USING (auth.uid() = user_id);

-- 4. FUNCTIONS & TRIGGERs
-- =====================================================

-- Auto-create Profile Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, username)
    VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'username');
    -- Initialize related tables
    INSERT INTO public.business_cards (user_id) VALUES (NEW.id);
    INSERT INTO public.user_settings (user_id) VALUES (NEW.id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Accept Connection RPC
CREATE OR REPLACE FUNCTION public.accept_connection(request_id UUID)
RETURNS VOID AS $$
DECLARE req RECORD;
BEGIN
    SELECT * INTO req FROM public.connection_requests WHERE id = request_id;
    IF req.receiver_id = auth.uid() THEN
        INSERT INTO public.connections (user_id, connected_user_id, status) VALUES (req.sender_id, req.receiver_id, 'accepted');
        INSERT INTO public.connections (user_id, connected_user_id, status) VALUES (req.receiver_id, req.sender_id, 'accepted');
        UPDATE public.connection_requests SET status = 'accepted' WHERE id = request_id;
        INSERT INTO public.notifications (user_id, title, body, type)
        VALUES (req.sender_id, 'Connection Accepted', 'You are now connected!', 'connection');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Register Push Token
CREATE OR REPLACE FUNCTION public.register_push_token(
    p_token TEXT,
    p_device_type TEXT,
    p_device_name TEXT
) RETURNS VOID AS $$
BEGIN
    INSERT INTO public.user_devices (user_id, token, device_type, device_name, last_active)
    VALUES (auth.uid(), p_token, p_device_type, p_device_name, NOW())
    ON CONFLICT (user_id, token) 
    DO UPDATE SET last_active = NOW(), device_name = p_device_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Unregister Token
CREATE OR REPLACE FUNCTION public.unregister_push_token(p_token TEXT)
RETURNS VOID AS $$
BEGIN
    DELETE FROM public.user_devices WHERE user_id = auth.uid() AND token = p_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add Portfolio Item RPC (Complex Insert)
CREATE OR REPLACE FUNCTION add_portfolio_item(
    p_content_type TEXT,
    p_title TEXT,
    p_description TEXT DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_link_url TEXT DEFAULT NULL,
    p_link_title TEXT DEFAULT NULL,
    p_tags TEXT[] DEFAULT '{}',
    p_additional_images TEXT[] DEFAULT '{}'
) RETURNS JSON AS $$
DECLARE
    v_new_id UUID;
BEGIN
    INSERT INTO portfolio_projects (
        user_id,
        name,
        description,
        image_url,
        project_url,
        link_title,
        content_type,
        tags,
        additional_images,
        created_at,
        updated_at
    ) VALUES (
        auth.uid(),
        p_title,
        p_description,
        p_image_url,
        p_link_url,
        p_link_title,
        p_content_type,
        p_tags,
        p_additional_images,
        NOW(),
        NOW()
    ) RETURNING id INTO v_new_id;

    RETURN json_build_object('success', true, 'id', v_new_id);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get User Portfolio RPC
CREATE OR REPLACE FUNCTION get_user_portfolio(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
    v_items JSON;
BEGIN
    SELECT json_agg(p) INTO v_items
    FROM (
        SELECT * FROM portfolio_projects
        WHERE user_id = p_user_id
        ORDER BY created_at DESC
    ) p;

    RETURN json_build_object('success', true, 'items', COALESCE(v_items, '[]'::json));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 5. STORAGE BUCKETS
-- =====================================================
INSERT INTO storage.buckets (id, name, public) 
VALUES 
    ('avatars', 'avatars', true), 
    ('event_covers', 'event_covers', true), 
    ('chat_attachments', 'chat_attachments', false),
    ('resumes', 'resumes', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies
-- Avatars & Resumes & Events (Public Read, Owner Upload)
CREATE POLICY "Public Read" ON storage.objects FOR SELECT 
USING ( bucket_id IN ('avatars', 'event_covers', 'resumes') );

CREATE POLICY "Owner Upload" ON storage.objects FOR INSERT 
WITH CHECK ( bucket_id IN ('avatars', 'event_covers', 'resumes') AND auth.uid() = owner );

CREATE POLICY "Owner Update" ON storage.objects FOR UPDATE USING ( auth.uid() = owner );
CREATE POLICY "Owner Delete" ON storage.objects FOR DELETE USING ( auth.uid() = owner );

-- Chat Attachments (Private)
CREATE POLICY "Chat Access" ON storage.objects FOR SELECT 
USING (bucket_id = 'chat_attachments' AND auth.uid() = owner);

CREATE POLICY "Chat Upload" ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'chat_attachments' AND auth.uid() = owner);
