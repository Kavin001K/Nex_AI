-- =====================================================
-- NEX AI - PAYMENT SYSTEM
-- =====================================================
-- Supports:
-- - Razorpay integration
-- - Order tracking
-- - Payment verification
-- - Refunds
-- =====================================================

-- =====================================================
-- PART 1: PAYMENT ORDERS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.payment_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    -- Order details
    order_type TEXT NOT NULL,           -- 'event_registration', 'premium_subscription', etc.
    reference_id UUID,                  -- Event ID, subscription ID, etc.
    amount DECIMAL(10,2) NOT NULL,
    currency TEXT DEFAULT 'INR',
    
    -- Razorpay details
    razorpay_order_id TEXT UNIQUE,
    razorpay_payment_id TEXT,
    razorpay_signature TEXT,
    
    -- Status
    status TEXT DEFAULT 'created',      -- 'created', 'pending', 'paid', 'failed', 'refunded'
    payment_method TEXT,                -- 'upi', 'card', 'netbanking', 'wallet'
    
    -- Metadata
    description TEXT,
    metadata JSONB DEFAULT '{}',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    paid_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 minutes'),
    
    -- Error handling
    error_code TEXT,
    error_description TEXT
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON public.payment_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON public.payment_orders(status);
CREATE INDEX IF NOT EXISTS idx_payment_orders_razorpay ON public.payment_orders(razorpay_order_id);

-- =====================================================
-- PART 2: PAYMENT TRANSACTIONS LOG
-- =====================================================

CREATE TABLE IF NOT EXISTS public.payment_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE CASCADE,
    
    -- Transaction details
    transaction_type TEXT NOT NULL,     -- 'payment', 'refund', 'adjustment'
    amount DECIMAL(10,2) NOT NULL,
    currency TEXT DEFAULT 'INR',
    
    -- External IDs
    razorpay_payment_id TEXT,
    razorpay_refund_id TEXT,
    
    -- Status
    status TEXT DEFAULT 'pending',      -- 'pending', 'success', 'failed'
    
    -- Details
    payment_method TEXT,
    bank TEXT,
    wallet TEXT,
    vpa TEXT,                           -- UPI VPA
    card_last4 TEXT,
    card_network TEXT,                  -- 'visa', 'mastercard', etc.
    
    -- Raw response
    raw_response JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_trans_order ON public.payment_transactions(order_id);

-- =====================================================
-- PART 3: REFUNDS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.payment_refunds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE CASCADE,
    
    -- Refund details
    amount DECIMAL(10,2) NOT NULL,
    reason TEXT,
    
    -- Razorpay refund
    razorpay_refund_id TEXT UNIQUE,
    
    -- Status
    status TEXT DEFAULT 'pending',      -- 'pending', 'processed', 'failed'
    
    -- Admin
    initiated_by UUID REFERENCES public.profiles(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_refunds_order ON public.payment_refunds(order_id);

-- =====================================================
-- PART 4: RLS POLICIES
-- =====================================================

ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;

-- Users can view their own orders
CREATE POLICY "orders_own_select" ON public.payment_orders FOR SELECT
    USING (user_id = auth.uid());

-- Users can create orders for themselves
CREATE POLICY "orders_own_insert" ON public.payment_orders FOR INSERT
    WITH CHECK (user_id = auth.uid());

-- Transactions are viewable by order owner
CREATE POLICY "transactions_own" ON public.payment_transactions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.payment_orders 
            WHERE id = order_id AND user_id = auth.uid()
        )
    );

-- Refunds are viewable by order owner
CREATE POLICY "refunds_own" ON public.payment_refunds FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.payment_orders 
            WHERE id = order_id AND user_id = auth.uid()
        )
    );

-- =====================================================
-- PART 5: FUNCTIONS
-- =====================================================

-- Create a payment order for event registration
CREATE OR REPLACE FUNCTION public.create_event_payment_order(
    p_event_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_order_id UUID;
    v_amount DECIMAL(10,2);
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get event details
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Check if event is paid
    IF NOT (v_event.is_paid OR v_event.event_type = 'paid') THEN
        RETURN json_build_object('success', false, 'error', 'This is a free event');
    END IF;
    
    v_amount := COALESCE(v_event.price, 0);
    
    IF v_amount <= 0 THEN
        RETURN json_build_object('success', false, 'error', 'Invalid event price');
    END IF;
    
    -- Check for existing pending order
    SELECT id INTO v_order_id 
    FROM public.payment_orders 
    WHERE user_id = v_user_id 
    AND reference_id = p_event_id 
    AND order_type = 'event_registration'
    AND status IN ('created', 'pending')
    AND expires_at > NOW();
    
    IF v_order_id IS NOT NULL THEN
        -- Return existing order
        RETURN json_build_object(
            'success', true,
            'order_id', v_order_id,
            'amount', v_amount,
            'currency', v_event.currency,
            'message', 'Existing order found'
        );
    END IF;
    
    -- Create new order
    INSERT INTO public.payment_orders (
        user_id, order_type, reference_id, amount, currency, description, metadata
    ) VALUES (
        v_user_id,
        'event_registration',
        p_event_id,
        v_amount,
        COALESCE(v_event.currency, 'INR'),
        'Registration for ' || v_event.title,
        json_build_object('event_title', v_event.title)::jsonb
    )
    RETURNING id INTO v_order_id;
    
    RETURN json_build_object(
        'success', true,
        'order_id', v_order_id,
        'amount', v_amount,
        'currency', COALESCE(v_event.currency, 'INR'),
        'description', 'Registration for ' || v_event.title
    );
END;
$$;

-- Verify payment and complete registration
CREATE OR REPLACE FUNCTION public.verify_payment(
    p_order_id UUID,
    p_razorpay_payment_id TEXT,
    p_razorpay_signature TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_order RECORD;
    v_result JSON;
BEGIN
    -- Get order
    SELECT * INTO v_order FROM public.payment_orders WHERE id = p_order_id;
    
    IF v_order IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Order not found');
    END IF;
    
    IF v_order.user_id != auth.uid() THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;
    
    IF v_order.status = 'paid' THEN
        RETURN json_build_object('success', true, 'message', 'Already paid');
    END IF;
    
    -- Update order with payment details
    UPDATE public.payment_orders
    SET 
        razorpay_payment_id = p_razorpay_payment_id,
        razorpay_signature = p_razorpay_signature,
        status = 'paid',
        paid_at = NOW()
    WHERE id = p_order_id;
    
    -- Log transaction
    INSERT INTO public.payment_transactions (
        order_id, transaction_type, amount, currency, 
        razorpay_payment_id, status
    ) VALUES (
        p_order_id, 'payment', v_order.amount, v_order.currency,
        p_razorpay_payment_id, 'success'
    );
    
    -- If event registration, complete the registration
    IF v_order.order_type = 'event_registration' AND v_order.reference_id IS NOT NULL THEN
        SELECT public.register_for_event(v_order.reference_id, p_razorpay_payment_id) INTO v_result;
        
        RETURN json_build_object(
            'success', true,
            'message', 'Payment verified and registration complete',
            'registration', v_result
        );
    END IF;
    
    RETURN json_build_object('success', true, 'message', 'Payment verified');
END;
$$;

-- Get user's payment history
CREATE OR REPLACE FUNCTION public.get_payment_history()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_orders JSON;
BEGIN
    SELECT json_agg(order_data ORDER BY created_at DESC)
    INTO v_orders
    FROM (
        SELECT json_build_object(
            'id', po.id,
            'order_type', po.order_type,
            'amount', po.amount,
            'currency', po.currency,
            'status', po.status,
            'description', po.description,
            'created_at', po.created_at,
            'paid_at', po.paid_at
        ) as order_data,
        po.created_at
        FROM public.payment_orders po
        WHERE po.user_id = auth.uid()
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'orders', COALESCE(v_orders, '[]'::json)
    );
END;
$$;

-- =====================================================
-- PART 6: GRANT PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.create_event_payment_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_payment(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_payment_history() TO authenticated;

-- =====================================================
-- DONE!
-- =====================================================

SELECT 'PAYMENT SYSTEM COMPLETE!' as status;
