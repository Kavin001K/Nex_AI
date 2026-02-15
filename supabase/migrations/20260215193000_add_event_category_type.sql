-- Add missing category and event_type columns to events table
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Networking',
ADD COLUMN IF NOT EXISTS event_type TEXT DEFAULT 'in_person';

-- Ensure we don't have conflicting constraints if we run this multiple times
-- (Standard ADD COLUMN IF NOT EXISTS handles this, but being safe)
