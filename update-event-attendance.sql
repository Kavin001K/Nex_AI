-- =====================================================
-- OPTIMIZED EVENT SYSTEM UPDATE
-- Adds entry/exit tracking and exit_pass_required setting
-- =====================================================

-- 1. Add exit_pass_required to events table
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS exit_pass_required BOOLEAN DEFAULT false;

-- 2. Add entry/exit time columns to event_applications
ALTER TABLE public.event_applications 
ADD COLUMN IF NOT EXISTS entry_time TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.event_applications 
ADD COLUMN IF NOT EXISTS exit_time TIMESTAMP WITH TIME ZONE;

-- 3. Ensure entry_pass_code exists
ALTER TABLE public.event_applications 
ADD COLUMN IF NOT EXISTS entry_pass_code TEXT;

-- 4. Create index for faster lookups
DROP INDEX IF EXISTS idx_event_applications_event_status;
CREATE INDEX idx_event_applications_event_status 
ON public.event_applications(event_id, status);

DROP INDEX IF EXISTS idx_event_applications_entry;
CREATE INDEX idx_event_applications_entry 
ON public.event_applications(event_id, entry_time) 
WHERE entry_time IS NOT NULL;

-- 5. Update RLS policies for event_applications
DROP POLICY IF EXISTS "Staff can manage applications" ON public.event_applications;
CREATE POLICY "Staff can manage applications"
    ON public.event_applications FOR ALL
    TO authenticated
    USING (
        user_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.event_roles er
            WHERE er.event_id = event_applications.event_id
            AND er.user_id = auth.uid()
            AND er.role IN ('chairman', 'coordinator', 'organizer', 'volunteer')
        )
    );

-- 6. Function to mark entry
CREATE OR REPLACE FUNCTION public.mark_event_entry(
    p_application_id UUID,
    p_event_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_application RECORD;
BEGIN
    v_user_id := auth.uid();
    
    -- Check if user is staff
    IF NOT EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = COALESCE(p_event_id, (SELECT event_id FROM public.event_applications WHERE id = p_application_id))
        AND er.user_id = v_user_id
    ) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    -- Update entry time
    UPDATE public.event_applications
    SET entry_time = NOW()
    WHERE id = p_application_id AND status = 'approved' AND entry_time IS NULL
    RETURNING * INTO v_application;
    
    IF v_application IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Application not found or already checked in');
    END IF;
    
    RETURN json_build_object('success', true, 'entry_time', v_application.entry_time);
END;
$$;

-- 7. Function to mark exit
CREATE OR REPLACE FUNCTION public.mark_event_exit(
    p_application_id UUID,
    p_event_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_application RECORD;
    v_event RECORD;
BEGIN
    v_user_id := auth.uid();
    
    -- Get event
    SELECT e.* INTO v_event 
    FROM public.events e
    WHERE e.id = COALESCE(p_event_id, (SELECT event_id FROM public.event_applications WHERE id = p_application_id));
    
    -- Check if exit pass is required
    IF NOT v_event.exit_pass_required THEN
        RETURN json_build_object('success', false, 'error', 'Exit pass not required for this event');
    END IF;
    
    -- Check if user is staff
    IF NOT EXISTS (
        SELECT 1 FROM public.event_roles er
        WHERE er.event_id = v_event.id AND er.user_id = v_user_id
    ) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    -- Update exit time
    UPDATE public.event_applications
    SET exit_time = NOW()
    WHERE id = p_application_id 
    AND status = 'approved' 
    AND entry_time IS NOT NULL 
    AND exit_time IS NULL
    RETURNING * INTO v_application;
    
    IF v_application IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Cannot mark exit - check if entry was marked first');
    END IF;
    
    RETURN json_build_object('success', true, 'exit_time', v_application.exit_time);
END;
$$;

-- 8. Grant permissions
GRANT EXECUTE ON FUNCTION public.mark_event_entry(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_event_exit(UUID, UUID) TO authenticated;

-- 9. Verification
SELECT 'Event System Updated!' as status,
       (SELECT COUNT(*) FROM information_schema.columns 
        WHERE table_name = 'event_applications' AND column_name = 'entry_time') as entry_time_exists,
       (SELECT COUNT(*) FROM information_schema.columns 
        WHERE table_name = 'events' AND column_name = 'exit_pass_required') as exit_pass_exists;
