-- =====================================================
-- EMERGENCY FIX: Clean up orphaned users and fix trigger
-- =====================================================
-- Run this in Supabase SQL Editor
-- =====================================================

-- Step 1: Check for users without profiles (orphaned users)
SELECT 
    u.id,
    u.email,
    u.created_at,
    CASE WHEN p.id IS NULL THEN 'NO PROFILE' ELSE 'HAS PROFILE' END as status
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
ORDER BY u.created_at DESC;

-- Step 2: Delete orphaned users (users without profiles)
-- This allows them to sign up fresh
DELETE FROM auth.users 
WHERE id NOT IN (SELECT id FROM public.profiles WHERE id IS NOT NULL);

-- Step 3: Drop and recreate the trigger with better error handling
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- Step 4: Create a more robust function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Insert the new profile with ON CONFLICT to handle duplicates
    INSERT INTO public.profiles (
        id,
        email,
        full_name,
        avatar_url,
        auth_provider,
        credits,
        subscription_tier,
        is_active,
        settings,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.email, ''),
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
        COALESCE(NEW.raw_app_meta_data->>'provider', 'email'),
        100,
        'free',
        true,
        '{"theme":"dark","notifications_enabled":true,"haptic_feedback":true}'::jsonb,
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = NOW();
    
    -- Create user settings (silently ignore if fails)
    INSERT INTO public.user_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    -- Create welcome notification
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (NEW.id, 'Welcome to NEX AI!', 'You have 100 credits to start creating.', 'success');
    
    RETURN NEW;
EXCEPTION 
    WHEN unique_violation THEN
        -- If there's a unique violation, just update the existing profile
        UPDATE public.profiles SET updated_at = NOW() WHERE id = NEW.id;
        RETURN NEW;
    WHEN OTHERS THEN
        -- Log error but don't fail the signup
        RAISE LOG 'handle_new_user error for user %: %', NEW.id, SQLERRM;
        RETURN NEW;
END;
$$;

-- Step 5: Recreate the trigger
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- Step 6: Verify the trigger exists
SELECT 
    trigger_name,
    event_manipulation,
    action_timing
FROM information_schema.triggers 
WHERE trigger_name = 'on_auth_user_created';

-- =====================================================
-- DONE! Now try signing up again with the same email
-- or use a different email address.
-- =====================================================
