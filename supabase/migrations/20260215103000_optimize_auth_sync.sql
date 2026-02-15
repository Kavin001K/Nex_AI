-- =====================================================
-- MIGRATION: 20260215103000_optimize_auth_sync.sql
-- Description: Sync profile completion status to auth user metadata to remove 5s race condition
-- =====================================================

-- 1. Create a function to sync profile changes to auth.users
CREATE OR REPLACE FUNCTION public.sync_profile_to_auth_metadata()
RETURNS TRIGGER AS $$
DECLARE
    is_complete BOOLEAN;
BEGIN
    -- Determine if the profile is complete
    -- Criteria: full_name exists and is not empty
    is_complete := (NEW.full_name IS NOT NULL AND length(trim(NEW.full_name)) > 0);

    -- Update auth.users metadata
    UPDATE auth.users
    SET raw_user_meta_data = 
        COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        jsonb_build_object('is_profile_complete', is_complete)
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create the trigger on profiles table
DROP TRIGGER IF EXISTS on_profile_update_sync_auth ON public.profiles;

CREATE TRIGGER on_profile_update_sync_auth
    AFTER INSERT OR UPDATE OF full_name
    ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_profile_to_auth_metadata();

-- 3. Backfill existing users
-- Run a one-time update for all existing profiles to ensure metadata is consistent
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN SELECT id, full_name FROM public.profiles LOOP
        UPDATE auth.users
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || 
            jsonb_build_object(
                'is_profile_complete', 
                (rec.full_name IS NOT NULL AND length(trim(rec.full_name)) > 0)
            )
        WHERE id = rec.id;
    END LOOP;
END;
$$;
