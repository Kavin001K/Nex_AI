-- ============================================
-- Fix Profile RLS Policies for Proper Updates
-- Date: 2024-12-17
-- Ensures users can update their own profiles
-- ============================================

-- Drop existing profile policies to recreate them
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

-- 1. SELECT policy - anyone can view public profiles, users can view their own
CREATE POLICY "profiles_select_policy" ON public.profiles
FOR SELECT USING (
    is_public = true OR auth.uid() = id
);

-- 2. UPDATE policy - users can update their own profile
CREATE POLICY "profiles_update_policy" ON public.profiles
FOR UPDATE USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- 3. INSERT policy - users can create their own profile
CREATE POLICY "profiles_insert_policy" ON public.profiles
FOR INSERT WITH CHECK (auth.uid() = id);

-- Verify RLS is enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Grant proper permissions
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT INSERT, UPDATE ON public.profiles TO authenticated;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Profile RLS policies fixed successfully!';
END $$;
