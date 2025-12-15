-- ============================================
-- NEX-ID SYSTEM MIGRATION & IDENTITY FIX (V2)
-- ============================================

-- 1. Create the Sequence for NEX-IDs (Starting at 10001)
CREATE SEQUENCE IF NOT EXISTS nex_id_seq START 10001;

-- 2. Add nex_id column to profiles
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS nex_id TEXT UNIQUE;

-- 3. Create Function to Generate NEX-ID
CREATE OR REPLACE FUNCTION generate_nex_id()
RETURNS TRIGGER AS $$
BEGIN
    -- Only assign if not already present
    IF NEW.nex_id IS NULL THEN
        NEW.nex_id := 'NEX-' || nextval('nex_id_seq');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Create Trigger to Auto-Assign NEX-ID on Insert
DROP TRIGGER IF EXISTS trigger_assign_nex_id ON profiles;
CREATE TRIGGER trigger_assign_nex_id
BEFORE INSERT ON profiles
FOR EACH ROW
EXECUTE FUNCTION generate_nex_id();

-- 5. Backfill Existing Users (Chronological Order)
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id FROM profiles WHERE nex_id IS NULL ORDER BY created_at ASC
    LOOP
        UPDATE profiles
        SET nex_id = 'NEX-' || nextval('nex_id_seq')
        WHERE id = r.id;
    END LOOP;
END;
$$;

-- 6. Add Indexes for High-Performance Search
CREATE INDEX IF NOT EXISTS idx_profiles_nex_id ON profiles(nex_id);
-- Enable Trigram extension for fuzzy search if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm ON profiles USING gin (full_name gin_trgm_ops);

-- ============================================
-- ROBUST BIDIRECTIONAL CONNECTION CHECK
-- ============================================

-- Drop check to ensure clean slate if signature changed
DROP FUNCTION IF EXISTS get_connection_status_bidirectional(UUID, UUID);

CREATE OR REPLACE FUNCTION get_connection_status_bidirectional(
    val_my_id UUID, 
    val_their_id UUID
)
RETURNS TABLE (
    status TEXT,
    direction TEXT,  -- 'sent', 'received', 'connected', 'none'
    connection_id UUID,
    request_id UUID
) LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    found_conn_id UUID;
    found_req_id UUID;
    found_sender_id UUID;
BEGIN
    -- 1. Check for Accepted Connection (Bidirectional)
    SELECT id INTO found_conn_id
    FROM connections
    WHERE (user_id = val_my_id AND connected_user_id = val_their_id)
       OR (user_id = val_their_id AND connected_user_id = val_my_id)
    LIMIT 1;

    IF found_conn_id IS NOT NULL THEN
        status := 'connected';
        direction := 'connected';
        connection_id := found_conn_id;
        RETURN NEXT;
        RETURN;
    END IF;

    -- 2. Check for Pending Request (Combined Check)
    -- We check connection_requests for any pending row between these two
    SELECT id, sender_id INTO found_req_id, found_sender_id
    FROM connection_requests
    WHERE ((sender_id = val_my_id AND receiver_id = val_their_id)
       OR (sender_id = val_their_id AND receiver_id = val_my_id))
    AND status = 'pending'
    LIMIT 1;

    IF found_req_id IS NOT NULL THEN
        status := 'pending';
        request_id := found_req_id;
        
        IF found_sender_id = val_my_id THEN
            direction := 'sent';
        ELSE
            direction := 'received';
        END IF;
        
        RETURN NEXT;
        RETURN;
    END IF;

    -- 3. No Relationship
    status := 'none';
    direction := 'none';
    RETURN NEXT;
    RETURN;
END;
$$;
