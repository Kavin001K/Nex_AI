-- =====================================================
-- NEX AI - EVENT ANALYTICS SYSTEM
-- =====================================================
-- Provides:
-- - Registration analytics
-- - Attendance tracking
-- - Revenue reports
-- - Engagement metrics
-- =====================================================

-- =====================================================
-- PART 1: ANALYTICS VIEWS (Materialized for performance)
-- =====================================================

-- Event registration analytics
CREATE OR REPLACE VIEW public.v_event_analytics AS
SELECT 
    e.id as event_id,
    e.title,
    e.organizer_id,
    e.start_date,
    e.end_date,
    e.max_attendees,
    e.is_paid,
    e.price,
    e.current_attendees,
    
    -- Registration counts
    COUNT(DISTINCT ea.id) FILTER (WHERE ea.status = 'approved') as confirmed_registrations,
    COUNT(DISTINCT ea.id) FILTER (WHERE ea.status = 'pending') as pending_registrations,
    COUNT(DISTINCT ea.id) FILTER (WHERE ea.status = 'cancelled') as cancelled_registrations,
    COUNT(DISTINCT ea.id) as total_registrations,
    
    -- Attendance
    COUNT(DISTINCT ea.id) FILTER (WHERE ea.entry_time IS NOT NULL) as checked_in_count,
    COUNT(DISTINCT ea.id) FILTER (WHERE ea.exit_time IS NOT NULL) as checked_out_count,
    
    -- Revenue (if paid event)
    COALESCE(SUM(ea.payment_amount) FILTER (WHERE ea.payment_status = 'completed'), 0) as total_revenue,
    
    -- Capacity
    CASE 
        WHEN e.max_attendees IS NULL THEN NULL
        ELSE ROUND((COUNT(DISTINCT ea.id) FILTER (WHERE ea.status = 'approved')::numeric / e.max_attendees) * 100, 1)
    END as capacity_percentage,
    
    -- Event status
    CASE 
        WHEN e.status = 'cancelled' THEN 'cancelled'
        WHEN NOW() > e.end_date THEN 'completed'
        WHEN NOW() >= e.start_date THEN 'ongoing'
        ELSE 'upcoming'
    END as event_status
    
FROM public.events e
LEFT JOIN public.event_applications ea ON ea.event_id = e.id
GROUP BY e.id, e.title, e.organizer_id, e.start_date, e.end_date, 
         e.max_attendees, e.is_paid, e.price, e.current_attendees, e.status;

-- =====================================================
-- PART 2: ANALYTICS FUNCTIONS
-- =====================================================

-- Get analytics for a specific event (for organizers)
CREATE OR REPLACE FUNCTION public.get_event_analytics(p_event_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_analytics RECORD;
    v_hourly_registrations JSON;
    v_daily_registrations JSON;
BEGIN
    v_user_id := auth.uid();
    
    -- Check if user is organizer or staff
    IF NOT public.is_event_staff(p_event_id, v_user_id) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    -- Get basic analytics
    SELECT * INTO v_analytics 
    FROM public.v_event_analytics 
    WHERE event_id = p_event_id;
    
    IF v_analytics IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Get registration trend (last 7 days)
    SELECT json_agg(daily ORDER BY date)
    INTO v_daily_registrations
    FROM (
        SELECT 
            DATE(applied_at) as date,
            COUNT(*) as count
        FROM public.event_applications
        WHERE event_id = p_event_id
        AND applied_at >= NOW() - INTERVAL '7 days'
        GROUP BY DATE(applied_at)
    ) daily;
    
    RETURN json_build_object(
        'success', true,
        'analytics', json_build_object(
            'event_id', v_analytics.event_id,
            'title', v_analytics.title,
            'event_status', v_analytics.event_status,
            'max_attendees', v_analytics.max_attendees,
            'registrations', json_build_object(
                'confirmed', v_analytics.confirmed_registrations,
                'pending', v_analytics.pending_registrations,
                'cancelled', v_analytics.cancelled_registrations,
                'total', v_analytics.total_registrations
            ),
            'attendance', json_build_object(
                'checked_in', v_analytics.checked_in_count,
                'checked_out', v_analytics.checked_out_count,
                'attendance_rate', CASE 
                    WHEN v_analytics.confirmed_registrations = 0 THEN 0
                    ELSE ROUND((v_analytics.checked_in_count::numeric / v_analytics.confirmed_registrations) * 100, 1)
                END
            ),
            'capacity', json_build_object(
                'max', v_analytics.max_attendees,
                'current', v_analytics.confirmed_registrations,
                'percentage', v_analytics.capacity_percentage,
                'is_full', v_analytics.max_attendees IS NOT NULL AND v_analytics.confirmed_registrations >= v_analytics.max_attendees
            ),
            'revenue', json_build_object(
                'total', v_analytics.total_revenue,
                'currency', 'INR',
                'avg_per_registration', CASE 
                    WHEN v_analytics.confirmed_registrations = 0 THEN 0
                    ELSE ROUND(v_analytics.total_revenue / v_analytics.confirmed_registrations, 2)
                END
            ),
            'registration_trend', COALESCE(v_daily_registrations, '[]'::json)
        )
    );
END;
$$;

-- Get organizer dashboard summary (all their events)
CREATE OR REPLACE FUNCTION public.get_organizer_dashboard()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_summary JSON;
    v_events JSON;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get summary stats
    SELECT json_build_object(
        'total_events', COUNT(DISTINCT e.id),
        'upcoming_events', COUNT(DISTINCT e.id) FILTER (WHERE NOW() < e.start_date AND e.status != 'cancelled'),
        'ongoing_events', COUNT(DISTINCT e.id) FILTER (WHERE NOW() >= e.start_date AND NOW() <= e.end_date AND e.status != 'cancelled'),
        'completed_events', COUNT(DISTINCT e.id) FILTER (WHERE NOW() > e.end_date),
        'total_registrations', SUM(CASE WHEN ea.status = 'approved' THEN 1 ELSE 0 END),
        'total_revenue', COALESCE(SUM(ea.payment_amount) FILTER (WHERE ea.payment_status = 'completed'), 0)
    )
    INTO v_summary
    FROM public.events e
    LEFT JOIN public.event_applications ea ON ea.event_id = e.id
    WHERE e.organizer_id = v_user_id
    OR EXISTS (SELECT 1 FROM public.event_roles WHERE event_id = e.id AND user_id = v_user_id);
    
    -- Get recent events with basic stats
    SELECT json_agg(event_data ORDER BY start_date DESC)
    INTO v_events
    FROM (
        SELECT json_build_object(
            'id', e.id,
            'title', e.title,
            'cover_image', e.cover_image_url,
            'start_date', e.start_date,
            'end_date', e.end_date,
            'status', CASE 
                WHEN e.status = 'cancelled' THEN 'cancelled'
                WHEN NOW() > e.end_date THEN 'completed'
                WHEN NOW() >= e.start_date THEN 'ongoing'
                ELSE 'upcoming'
            END,
            'registrations', COUNT(DISTINCT ea.id) FILTER (WHERE ea.status = 'approved'),
            'checked_in', COUNT(DISTINCT ea.id) FILTER (WHERE ea.entry_time IS NOT NULL),
            'max_attendees', e.max_attendees,
            'revenue', COALESCE(SUM(ea.payment_amount) FILTER (WHERE ea.payment_status = 'completed'), 0)
        ) as event_data,
        e.start_date
        FROM public.events e
        LEFT JOIN public.event_applications ea ON ea.event_id = e.id
        WHERE e.organizer_id = v_user_id
        OR EXISTS (SELECT 1 FROM public.event_roles WHERE event_id = e.id AND user_id = v_user_id)
        GROUP BY e.id, e.title, e.cover_image_url, e.start_date, e.end_date, e.max_attendees, e.status
        LIMIT 10
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'summary', v_summary,
        'events', COALESCE(v_events, '[]'::json)
    );
END;
$$;

-- Get attendee list for an event
-- Drop any existing overloaded versions to prevent ambiguous function error
DROP FUNCTION IF EXISTS public.get_event_attendees(UUID);
DROP FUNCTION IF EXISTS public.get_event_attendees(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.get_event_attendees(
    p_event_id UUID,
    p_status TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_attendees JSON;
BEGIN
    v_user_id := auth.uid();
    
    IF NOT public.is_event_staff(p_event_id, v_user_id) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    SELECT json_agg(attendee ORDER BY applied_at DESC)
    INTO v_attendees
    FROM (
        SELECT json_build_object(
            'id', ea.id,
            'user_id', ea.user_id,
            'name', p.full_name,
            'avatar', p.avatar_url,
            'email', p.email,
            'job_title', p.job_title,
            'company', p.company_name,
            'status', ea.status,
            'entry_pass', ea.entry_pass_code,
            'payment_status', ea.payment_status,
            'applied_at', ea.applied_at,
            'entry_time', ea.entry_time,
            'exit_time', ea.exit_time
        ) as attendee,
        ea.applied_at
        FROM public.event_applications ea
        JOIN public.profiles p ON p.id = ea.user_id
        WHERE ea.event_id = p_event_id
        AND (p_status IS NULL OR ea.status = p_status)
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'attendees', COALESCE(v_attendees, '[]'::json)
    );
END;
$$;

-- =====================================================
-- PART 3: GRANT PERMISSIONS
-- =====================================================

GRANT EXECUTE ON FUNCTION public.get_event_analytics(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_organizer_dashboard() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_attendees(UUID, TEXT) TO authenticated;

-- =====================================================
-- DONE!
-- =====================================================

SELECT 'EVENT ANALYTICS SYSTEM COMPLETE!' as status;
