-- =====================================================
-- FIX: DROP EXISTING FUNCTIONS FIRST
-- Run this BEFORE the main event system SQL
-- =====================================================

-- Drop existing functions (exact signatures)
DROP FUNCTION IF EXISTS public.get_event_details(uuid);
DROP FUNCTION IF EXISTS public.register_for_event(uuid);
DROP FUNCTION IF EXISTS public.add_event_media(uuid,text,text,text,text,text,integer,boolean);
DROP FUNCTION IF EXISTS public.delete_event_media(uuid);

SELECT 'Functions dropped! Now run add-event-media-system.sql' as status;
