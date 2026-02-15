-- Update events table to match frontend requirements
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS address TEXT,
ADD COLUMN IF NOT EXISTS country TEXT,
ADD COLUMN IF NOT EXISTS registration_start_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS registration_deadline TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_paid BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS ticket_price NUMERIC,
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR',
ADD COLUMN IF NOT EXISTS auto_approve BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS enable_waitlist BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS current_attendees INTEGER DEFAULT 0;

-- Rename location_name to venue_name if it exists, otherwise add venue_name
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'location_name') THEN
        ALTER TABLE public.events RENAME COLUMN location_name TO venue_name;
    ELSE
        ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue_name TEXT;
    END IF;
END $$;

-- Create event_media table
CREATE TABLE IF NOT EXISTS public.event_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL, -- 'poster', 'gallery', 'previous_photo'
    title TEXT,
    description TEXT,
    thumbnail_url TEXT,
    duration_seconds INTEGER,
    is_featured BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    uploaded_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create event_roles table
CREATE TABLE IF NOT EXISTS public.event_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('organizer', 'chairman', 'speaker', 'moderator', 'sponsor')),
    assigned_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(event_id, user_id, role)
);

-- Enable RLS for new tables
ALTER TABLE public.event_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_roles ENABLE ROW LEVEL SECURITY;

-- RLS Policies for event_media
CREATE POLICY "Public Read Media" ON public.event_media FOR SELECT USING (true);
CREATE POLICY "Organizer Manage Media" ON public.event_media FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.events e 
        WHERE e.id = event_media.event_id AND e.organizer_id = auth.uid()
    )
    OR
    uploaded_by = auth.uid()
);

-- RLS Policies for event_roles
CREATE POLICY "Public Read Roles" ON public.event_roles FOR SELECT USING (true);
CREATE POLICY "Organizer Manage Roles" ON public.event_roles FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.events e 
        WHERE e.id = event_roles.event_id AND e.organizer_id = auth.uid()
    )
);

-- Create add_event_media RPC function
CREATE OR REPLACE FUNCTION public.add_event_media(
    p_event_id UUID,
    p_media_url TEXT,
    p_media_type TEXT,
    p_title TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_thumbnail_url TEXT DEFAULT NULL,
    p_duration_seconds INTEGER DEFAULT NULL,
    p_is_featured BOOLEAN DEFAULT false
) RETURNS JSON AS $$
DECLARE
    v_new_id UUID;
    v_order INTEGER;
BEGIN
    -- Get next display order
    SELECT COALESCE(MAX(display_order), -1) + 1 INTO v_order
    FROM public.event_media
    WHERE event_id = p_event_id;

    INSERT INTO public.event_media (
        event_id,
        media_url,
        media_type,
        title,
        description,
        thumbnail_url,
        duration_seconds,
        is_featured,
        display_order,
        uploaded_by
    ) VALUES (
        p_event_id,
        p_media_url,
        p_media_type,
        p_title,
        p_description,
        p_thumbnail_url,
        p_duration_seconds,
        p_is_featured,
        v_order,
        auth.uid()
    ) RETURNING id INTO v_new_id;

    RETURN json_build_object('success', true, 'id', v_new_id);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
