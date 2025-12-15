-- ============================================
-- NEX-ID DATA MIGRATION SCRIPT
-- ============================================

-- This script will standardise ALL existing profiles to the new NEXIN format.
-- It processes users chronologically by their join date.

DO $$
DECLARE
    r RECORD;
    v_count INT := 0;
BEGIN
    -- 1. Reset the Tracker to Start State (Safety Step)
    -- Ensures the very first user gets NEXIN250001A
    UPDATE nex_id_tracker 
    SET current_year = 25, 
        current_seq = 0, 
        current_suffix = 'A' 
    WHERE lock_id = TRUE;

    -- 2. Loop through all users ordered by creation time
    -- We take a lock for each update to ensure the sequence is perfect.
    FOR r IN SELECT id FROM profiles ORDER BY created_at ASC
    LOOP
        UPDATE profiles
        SET nex_id = generate_custom_nex_id()
        WHERE id = r.id;
        
        v_count := v_count + 1;
    END LOOP;

    RAISE NOTICE 'Migration Complete. Updated % profiles to new NEX-ID format.', v_count;
END;
$$;
