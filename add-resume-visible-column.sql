-- =====================================================
-- ADD RESUME VISIBILITY COLUMN TO PROFILES
-- =====================================================
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Add resume_visible column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS resume_visible BOOLEAN DEFAULT true;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.resume_visible IS 'Whether the resume is visible to other users';

-- =====================================================
-- DONE! Now the resume visibility toggle will work.
-- =====================================================
