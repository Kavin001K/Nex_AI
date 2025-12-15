-- =====================================================
-- GRANT EVENT CREATION PERMISSION
-- Run this to allow a specific user to create events
-- =====================================================

-- Replace YOUR_USER_ID with your actual user ID from Supabase Auth
-- You can find it in: Supabase → Authentication → Users → click on your email

-- Option 1: Grant to yourself (replace with your ID)
UPDATE public.profiles 
SET is_event_organizer = true, is_event_host = true 
WHERE id = '0ec9ac1f-2a63-4bb2-b117-8c5c93e161e3';

-- Option 2: Grant to a specific email
-- UPDATE public.profiles 
-- SET is_event_organizer = true, is_event_host = true 
-- WHERE email = 'your@email.com';

-- Verify who has permission
SELECT id, full_name, email, is_event_organizer, is_event_host
FROM public.profiles 
WHERE is_event_organizer = true OR is_event_host = true;
