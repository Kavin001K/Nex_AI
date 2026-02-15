
-- Add card customization columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS card_theme text DEFAULT 'slate',
ADD COLUMN IF NOT EXISTS card_font text DEFAULT 'modern';

-- Add comment
COMMENT ON COLUMN public.profiles.card_theme IS 'Theme ID for the digital business card';
COMMENT ON COLUMN public.profiles.card_font IS 'Font style ID for the digital business card';
