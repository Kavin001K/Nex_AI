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

-- Create sample demo users for testing (replace USER_ID with your actual user id)
-- First, get your user ID from auth.users and substitute it below

-- Sample connection profiles - INSERT these if they don't exist
INSERT INTO profiles (id, full_name, headline, job_title, company_name, city, country, professional_category, avatar_url, connection_count, is_public, is_profile_complete)
VALUES 
    ('11111111-1111-1111-1111-111111111111', 'Alex Johnson', 'Product Designer at Google', 'Product Designer', 'Google', 'San Francisco', 'USA', 'employee', 'https://randomuser.me/api/portraits/men/32.jpg', 234, true, true),
    ('22222222-2222-2222-2222-222222222222', 'Sarah Chen', 'Founder & CEO at TechFlow', 'CEO', 'TechFlow', 'New York', 'USA', 'founder', 'https://randomuser.me/api/portraits/women/44.jpg', 567, true, true),
    ('33333333-3333-3333-3333-333333333333', 'Raj Patel', 'Senior Software Engineer', 'Senior Engineer', 'Microsoft', 'Seattle', 'USA', 'employee', 'https://randomuser.me/api/portraits/men/67.jpg', 189, true, true),
    ('44444444-4444-4444-4444-444444444444', 'Emma Wilson', 'Venture Partner at Sequoia', 'Venture Partner', 'Sequoia Capital', 'San Francisco', 'USA', 'investor', 'https://randomuser.me/api/portraits/women/28.jpg', 892, true, true),
    ('55555555-5555-5555-5555-555555555555', 'Michael Brown', 'Freelance UX Consultant', 'UX Consultant', 'Independent', 'Austin', 'USA', 'freelancer', 'https://randomuser.me/api/portraits/men/22.jpg', 156, true, true)
ON CONFLICT (id) DO NOTHING;

-- Function to add sample connections for a user
CREATE OR REPLACE FUNCTION add_sample_connections(user_uuid UUID)
RETURNS void AS $$
DECLARE
    sample_ids UUID[] := ARRAY[
        '11111111-1111-1111-1111-111111111111'::UUID,
        '22222222-2222-2222-2222-222222222222'::UUID,
        '33333333-3333-3333-3333-333333333333'::UUID,
        '44444444-4444-4444-4444-444444444444'::UUID,
        '55555555-5555-5555-5555-555555555555'::UUID
    ];
    sample_id UUID;
    strength INT;
BEGIN
    FOREACH sample_id IN ARRAY sample_ids
    LOOP
        -- Random relationship strength between 40 and 90
        strength := 40 + floor(random() * 50)::int;
        
        -- Insert connection if it doesn't exist
        INSERT INTO connections (user_id, connected_user_id, relationship_strength, connected_via, is_favorite)
        VALUES (user_uuid, sample_id, strength, 'qr_scan', random() > 0.7)
        ON CONFLICT DO NOTHING;
        
        -- Insert reverse connection
        INSERT INTO connections (user_id, connected_user_id, relationship_strength, connected_via, is_favorite)
        VALUES (sample_id, user_uuid, strength, 'qr_scan', false)
        ON CONFLICT DO NOTHING;
    END LOOP;
    
    -- Update connection count for the user
    UPDATE profiles 
    SET connection_count = (SELECT COUNT(*) FROM connections WHERE user_id = user_uuid)
    WHERE id = user_uuid;
END;
$$ LANGUAGE plpgsql;

-- USAGE: Call this function with your user ID to add sample connections
-- Example: SELECT add_sample_connections('YOUR-USER-UUID-HERE');

-- If you want to add sample connections for ALL users:
-- SELECT add_sample_connections(id) FROM profiles WHERE is_profile_complete = true;

COMMENT ON FUNCTION add_sample_connections IS 'Adds 5 sample connections for testing the network features';
