-- ============================================
-- NEX-ID GENERATION SYSTEM (NEXIN Format)
-- ============================================

-- 1. Create a Singleton Tracker Table
-- This is much faster than scanning the profiles table and solves the sorting problem.
CREATE TABLE IF NOT EXISTS nex_id_tracker (
    lock_id BOOLEAN PRIMARY KEY DEFAULT TRUE, -- Enforces singleton row
    current_year INTEGER NOT NULL,
    current_seq INTEGER NOT NULL,
    current_suffix CHAR(1) NOT NULL,
    CONSTRAINT single_row_check CHECK (lock_id)
);

-- Initialize the tracker if empty
-- We start at Sequence 0 so the first call becomes 1
INSERT INTO nex_id_tracker (lock_id, current_year, current_seq, current_suffix)
VALUES (TRUE, 25, 0, 'A')
ON CONFLICT DO NOTHING;

-- 2. The Generation Function
CREATE OR REPLACE FUNCTION generate_custom_nex_id()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_year INT;
    v_seq INT;
    v_suffix CHAR(1);
    v_real_year INT;
    v_new_id TEXT;
BEGIN
    -- LOCKING: 
    -- We lock the tracker row. This ensures that if multiple users sign up 
    -- at the exact same millisecond, they queue up here one by one.
    SELECT current_year, current_seq, current_suffix
    INTO v_year, v_seq, v_suffix
    FROM nex_id_tracker
    WHERE lock_id = TRUE
    FOR UPDATE; -- Critical: Locks the row for this transaction

    -- 1. Get Real Year (last 2 digits)
    v_real_year := CAST(to_char(now(), 'YY') AS INT);

    -- 2. Logic Check
    IF v_real_year > v_year THEN
        -- Year rolled over (e.g., 25 -> 26). Reset everything.
        v_year := v_real_year;
        v_seq := 1;
        v_suffix := 'A';
    ELSE
        -- Same year, increment sequence
        v_seq := v_seq + 1;

        -- 3. Rollover Logic (9999 -> 0001 + Next Letter)
        IF v_seq > 9999 THEN
            v_seq := 1;
            
            -- Increment character from A -> B -> ... Z
            IF v_suffix = 'Z' THEN
                RAISE EXCEPTION 'NEX-ID Suffix Limit Reached (Z). Admin intervention required to extend format.';
            ELSE
                v_suffix := chr(ascii(v_suffix) + 1);
            END IF;
        END IF;
    END IF;

    -- 4. Update the Tracker
    UPDATE nex_id_tracker
    SET current_year = v_year,
        current_seq = v_seq,
        current_suffix = v_suffix
    WHERE lock_id = TRUE;

    -- 5. Construct the ID
    -- Format: NEXID + YY + XXXX + S
    -- LPAD ensures 0001 format
    v_new_id := 'NEXID' || v_year || LPAD(v_seq::TEXT, 4, '0') || v_suffix;

    RETURN v_new_id;
END;
$$;

-- 3. Trigger for Auto-Assignment
CREATE OR REPLACE FUNCTION trigger_set_nex_id()
RETURNS TRIGGER AS $$
BEGIN
    -- Only assign if NULL
    IF NEW.nex_id IS NULL THEN
        NEW.nex_id := generate_custom_nex_id();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_auto_nex_id ON profiles;
CREATE TRIGGER trg_auto_nex_id
BEFORE INSERT ON profiles
FOR EACH ROW
EXECUTE FUNCTION trigger_set_nex_id();
