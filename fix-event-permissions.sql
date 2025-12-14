-- ============================================
-- RESTRICTED EVENT CREATION PERMISSIONS
-- Only specific users can create events
-- ============================================

-- Drop ALL existing event policies first
DROP POLICY IF EXISTS "Authenticated users can create events" ON public.events;
DROP POLICY IF EXISTS "Users can update their own events" ON public.events;
DROP POLICY IF EXISTS "Users can delete their own events" ON public.events;
DROP POLICY IF EXISTS "Events are viewable by everyone" ON public.events;
DROP POLICY IF EXISTS "Anyone can view events" ON public.events;
DROP POLICY IF EXISTS "Profile owners can create events" ON public.events;
DROP POLICY IF EXISTS "Public events are viewable by all" ON public.events;
DROP POLICY IF EXISTS "Organizers can update their events" ON public.events;
DROP POLICY IF EXISTS "Organizers can delete their events" ON public.events;
DROP POLICY IF EXISTS "Only organizers can create events" ON public.events;
DROP POLICY IF EXISTS "Public events are viewable" ON public.events;
DROP POLICY IF EXISTS "Creators can update their events" ON public.events;
DROP POLICY IF EXISTS "Creators can delete their events" ON public.events;
DROP POLICY IF EXISTS "Anyone can view public events" ON public.events;
DROP POLICY IF EXISTS "Event hosts can create events" ON public.events;
DROP POLICY IF EXISTS "Event hosts can update own events" ON public.events;
DROP POLICY IF EXISTS "Event hosts can delete own events" ON public.events;

-- Enable RLS
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- ============================================
-- WHITELIST APPROACH: Only specific user can create
-- ============================================

-- Add is_event_organizer column to profiles if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'is_event_organizer'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN is_event_organizer BOOLEAN DEFAULT false;
    END IF;
END $$;

-- Reset all event organizer permissions first
UPDATE public.profiles SET is_event_organizer = false;

-- GRANT EVENT CREATION PERMISSION TO SPECIFIC USER ONLY
UPDATE public.profiles 
SET is_event_organizer = true 
WHERE id = '0ec9ac1f-2a63-4bb2-b117-8c5c93e161e3';

-- CREATE EVENTS: ONLY users with is_event_organizer = true can create
-- Using organizer_id (the correct column name in events table)
CREATE POLICY "Only organizers can create events"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = organizer_id 
    AND EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() 
        AND is_event_organizer = true
    )
);

-- VIEW EVENTS: Everyone can see public events
CREATE POLICY "Public events are viewable"
ON public.events
FOR SELECT
TO authenticated
USING (is_public = true OR organizer_id = auth.uid());

-- UPDATE EVENTS: Only organizer can update
CREATE POLICY "Organizers can update their events"
ON public.events
FOR UPDATE
TO authenticated
USING (organizer_id = auth.uid())
WITH CHECK (organizer_id = auth.uid());

-- DELETE EVENTS: Only organizer can delete
CREATE POLICY "Organizers can delete their events"
ON public.events
FOR DELETE
TO authenticated
USING (organizer_id = auth.uid());

-- ============================================
-- VERIFICATION
-- ============================================

SELECT 
    id, 
    full_name, 
    is_event_organizer,
    CASE 
        WHEN is_event_organizer = true THEN '✅ Can create events'
        ELSE '❌ Cannot create events'
    END as event_permission
FROM public.profiles 
WHERE id = '0ec9ac1f-2a63-4bb2-b117-8c5c93e161e3';

-- Show all users with event creation permission
SELECT 
    '--- Users with Event Creation Permission ---' as info;

SELECT id, full_name, email
FROM public.profiles 
WHERE is_event_organizer = true;
