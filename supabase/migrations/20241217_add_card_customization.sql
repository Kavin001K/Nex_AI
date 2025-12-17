-- Add customization columns to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS card_theme text DEFAULT 'midnight';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS card_font text DEFAULT 'modern';
