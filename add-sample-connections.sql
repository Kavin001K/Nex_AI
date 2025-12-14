-- NEX Networking App - Add Card Theme Column
-- Run this after the main schema is set up

-- Add card_theme column to profiles if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'card_theme') THEN
        ALTER TABLE profiles ADD COLUMN card_theme TEXT DEFAULT 'midnight';
    END IF;
END $$;

-- Add font_style column as well
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'font_style') THEN
        ALTER TABLE profiles ADD COLUMN font_style TEXT DEFAULT 'modern';
    END IF;
END $$;

-- ============================================================
-- NOTE: You cannot insert fake profiles in Supabase!
-- The profiles table has a foreign key to auth.users.
-- Sample connections can only be made between REAL users.
-- ============================================================

-- To test messaging/connections, you need to:
-- 1. Create multiple real user accounts in your app
-- 2. Or use the Supabase Dashboard > Authentication to create test users
-- 3. Then manually connect them using the app's QR/NFC features

-- If you want to get existing user IDs to test with:
-- SELECT id, email FROM auth.users LIMIT 10;

-- Function to connect a user to ALL other real users (for testing)
-- This creates bi-directional connections between real users only
CREATE OR REPLACE FUNCTION connect_user_to_others(target_user_uuid UUID)
RETURNS TABLE(connected_to TEXT, status TEXT) AS $$
DECLARE
    other_user RECORD;
    strength INT;
BEGIN
    FOR other_user IN 
        SELECT id, full_name FROM profiles 
        WHERE id != target_user_uuid 
        AND id IN (SELECT id FROM auth.users) -- Only real users
        LIMIT 10 -- Limit to prevent too many connections
    LOOP
        -- Random relationship strength between 40 and 90
        strength := 40 + floor(random() * 50)::int;
        
        -- Insert connection if it doesn't exist
        INSERT INTO connections (user_id, connected_user_id, relationship_strength, connected_via, is_favorite)
        VALUES (target_user_uuid, other_user.id, strength, 'qr_scan', random() > 0.7)
        ON CONFLICT DO NOTHING;
        
        -- Insert reverse connection
        INSERT INTO connections (user_id, connected_user_id, relationship_strength, connected_via, is_favorite)
        VALUES (other_user.id, target_user_uuid, strength, 'qr_scan', false)
        ON CONFLICT DO NOTHING;
        
        connected_to := other_user.full_name;
        status := 'Connected';
        RETURN NEXT;
    END LOOP;
    
    -- Update connection count for the user
    UPDATE profiles 
    SET connection_count = (SELECT COUNT(*) FROM connections WHERE user_id = target_user_uuid)
    WHERE id = target_user_uuid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION connect_user_to_others TO authenticated;

-- ============================================================
-- USAGE EXAMPLES:
-- ============================================================

-- 1. First, find your user ID:
--    SELECT id, email, raw_user_meta_data->>'full_name' as name FROM auth.users;

-- 2. Connect yourself to all other users:
--    SELECT * FROM connect_user_to_others('YOUR-ACTUAL-UUID-HERE');

-- 3. Or connect ALL users to each other (creates a fully connected network):
--    SELECT connect_user_to_others(id) FROM auth.users;

COMMENT ON FUNCTION connect_user_to_others IS 'Connects a user to all other real users for testing network features';
