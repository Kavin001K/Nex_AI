-- Option 1: Add a JSONB column to the existing profiles table (Recommended)
-- This is flexible and allows you to store the entire nested object from the Frontend directly.

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS onboarding_data JSONB DEFAULT '{}'::jsonb;

-- Add a comment to explain what this column is for
COMMENT ON COLUMN public.profiles.onboarding_data IS 'Stores the full questionnaire responses from the signup flow (Identity, Goals, Skills, Vibe, etc.)';

-- Option 2: If you prefer a separate table to keep the profiles table clean
-- CREATE TABLE public.onboarding_responses (
--     id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
--     user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
--     identity JSONB,
--     goals JSONB,
--     expertise JSONB,
--     style JSONB,
--     social JSONB,
--     created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
--     updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
-- );

-- Enable Row Level Security (RLS) if you use the separate table
-- ALTER TABLE public.onboarding_responses ENABLE ROW LEVEL SECURITY;

-- CREATE POLICY "Users can view their own onboarding data" 
-- ON public.onboarding_responses FOR SELECT 
-- USING (auth.uid() = user_id);

-- CREATE POLICY "Users can insert their own onboarding data" 
-- ON public.onboarding_responses FOR INSERT 
-- WITH CHECK (auth.uid() = user_id);

-- CREATE POLICY "Users can update their own onboarding data" 
-- ON public.onboarding_responses FOR UPDATE 
-- USING (auth.uid() = user_id);
