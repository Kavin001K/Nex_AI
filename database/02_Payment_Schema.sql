-- ============================================
-- PAYMENT SYSTEM SCHEMA & LOGIC (INR SUPPORT)
-- ============================================

-- 1. Create Payments Table
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    event_id UUID REFERENCES events(id),
    amount NUMERIC NOT NULL,
    currency TEXT DEFAULT 'INR',
    status TEXT DEFAULT 'pending', -- pending, completed, failed, refunded
    provider TEXT DEFAULT 'mock', -- razorpay, stripe, mock
    provider_order_id TEXT,
    provider_payment_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Add Payment Tracking to Applications
ALTER TABLE event_applications
ADD COLUMN IF NOT EXISTS payment_id UUID REFERENCES payments(id),
ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'not_required';

-- 3. RLS Policies
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own payments" ON payments;
CREATE POLICY "Users can view own payments" ON payments FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own payments" ON payments;
CREATE POLICY "Users can insert own payments" ON payments FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own payments" ON payments;
CREATE POLICY "Users can update own payments" ON payments FOR UPDATE USING (auth.uid() = user_id);

-- 4. RPC: Create Payment Order
DROP FUNCTION IF EXISTS create_event_payment_order(UUID);
CREATE OR REPLACE FUNCTION create_event_payment_order(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_event_price NUMERIC;
    v_order_id UUID;
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    -- Check event price
    SELECT price INTO v_event_price FROM events WHERE id = p_event_id;
    
    IF v_event_price IS NULL OR v_event_price <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event is free');
    END IF;

    -- Create Payment Record
    INSERT INTO payments (user_id, event_id, amount, status, provider)
    VALUES (v_user_id, p_event_id, v_event_price, 'pending', 'mock')
    RETURNING id INTO v_order_id;

    RETURN jsonb_build_object(
        'success', true, 
        'order_id', v_order_id, 
        'amount', v_event_price, 
        'currency', 'INR',
        'description', 'Event Registration'
    );
END;
$$;

-- 5. RPC: Verify Payment
DROP FUNCTION IF EXISTS verify_payment(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION verify_payment(
    p_order_id UUID, 
    p_razorpay_payment_id TEXT DEFAULT NULL,
    p_razorpay_signature TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_payment_record RECORD;
BEGIN
    SELECT * INTO v_payment_record FROM payments WHERE id = p_order_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found');
    END IF;

    -- Update status to completed (In real scenario, verify signature here)
    UPDATE payments 
    SET status = 'completed', 
        provider_payment_id = p_razorpay_payment_id,
        updated_at = now()
    WHERE id = p_order_id;

    RETURN jsonb_build_object('success', true, 'message', 'Payment Verified');
END;
$$;

-- 6. RPC: Register with Verified Payment
DROP FUNCTION IF EXISTS register_with_payment(UUID, UUID);
CREATE OR REPLACE FUNCTION register_with_payment(p_event_id UUID, p_payment_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_payment_status TEXT;
    v_ticket_id UUID;
    v_pass_code TEXT;
BEGIN
    -- Verify Payment Status
    SELECT status INTO v_payment_status FROM payments WHERE id = p_payment_id AND event_id = p_event_id;
    
    IF v_payment_status != 'completed' THEN
         RETURN jsonb_build_object('success', false, 'error', 'Payment not completed');
    END IF;

    -- Check if application exists
    IF EXISTS (SELECT 1 FROM event_applications WHERE event_id = p_event_id AND user_id = auth.uid()) THEN
         RETURN jsonb_build_object('success', false, 'error', 'Already registered');
    END IF;
    
    v_pass_code := 'NEX-' || upper(substring(md5(random()::text) from 1 for 8));

    -- Create Application
    INSERT INTO event_applications (
        event_id, 
        user_id, 
        status, 
        entry_pass_code, 
        payment_status, 
        payment_id
    )
    VALUES (
        p_event_id, 
        auth.uid(), 
        'approved', 
        v_pass_code,
        'completed',
        p_payment_id
    )
    RETURNING id INTO v_ticket_id;

    -- Update Event Count
    UPDATE events SET current_attendees = coalesce(current_attendees, 0) + 1 WHERE id = p_event_id;

    RETURN jsonb_build_object(
        'success', true, 
        'ticket_id', v_ticket_id,
        'entry_pass', v_pass_code
    );
END;
$$;

-- 7. Trigger: Enforce Payment for Paid Events (Anti-Bypass)
CREATE OR REPLACE FUNCTION check_paid_event_registration()
RETURNS TRIGGER AS $$
DECLARE
    v_is_paid BOOLEAN;
    v_price NUMERIC;
BEGIN
    -- Get Event Info
    SELECT is_paid, price INTO v_is_paid, v_price FROM events WHERE id = NEW.event_id;
    
    -- If event is paid, ensure payment_status is completed and payment_id is valid
    IF v_is_paid AND v_price > 0 THEN
        IF NEW.payment_status != 'completed' OR NEW.payment_id IS NULL THEN
            RAISE EXCEPTION 'Payment required for this event.';
        END IF;

        -- Verify payment record exists and is completed linked to this user
        IF NOT EXISTS (SELECT 1 FROM payments WHERE id = NEW.payment_id AND status = 'completed' AND user_id = NEW.user_id) THEN
             RAISE EXCEPTION 'Invalid or unverified payment reference.';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_payment_check ON event_applications;
CREATE TRIGGER enforce_payment_check
BEFORE INSERT ON event_applications
FOR EACH ROW
EXECUTE FUNCTION check_paid_event_registration();
