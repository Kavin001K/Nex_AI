


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "public";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."accept_connection_request"("requester_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_request RECORD;
BEGIN
    -- Find pending request
    SELECT * INTO v_request
    FROM public.connection_requests
    WHERE sender_id = requester_id
    AND receiver_id = v_current_user
    AND status = 'pending';

    IF v_request IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Request not found');
    END IF;

    -- Update request status
    UPDATE public.connection_requests
    SET status = 'accepted', responded_at = NOW()
    WHERE id = v_request.id;

    -- Create bidirectional connection
    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (v_current_user, requester_id, 'accepted', v_request.request_via)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (requester_id, v_current_user, 'accepted', v_request.request_via)
    ON CONFLICT DO NOTHING;

    -- Update counts
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = v_current_user;
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = requester_id;

    -- Notify requester
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        requester_id,
        'Connection Accepted! 🎉',
        'Your connection request was accepted!',
        'connection_accepted',
        v_current_user
    );

    RETURN jsonb_build_object('success', true, 'message', 'Connection accepted');
END;
$$;


ALTER FUNCTION "public"."accept_connection_request"("requester_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_credits"("p_user_id" "uuid", "p_amount" integer, "p_type" "text", "p_description" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_new_balance INTEGER;
BEGIN
    -- Update user's credits and get new balance
    UPDATE public.profiles
    SET credits = credits + p_amount
    WHERE id = p_user_id
    RETURNING credits INTO v_new_balance;
    
    -- Check if user exists
    IF v_new_balance IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found'
        );
    END IF;
    
    -- Log the transaction
    INSERT INTO public.credit_transactions (
        user_id,
        amount,
        balance_after,
        type,
        description
    )
    VALUES (
        p_user_id,
        p_amount,
        v_new_balance,
        p_type,
        p_description
    );
    
    -- Return success
    RETURN jsonb_build_object(
        'success', true,
        'new_balance', v_new_balance
    );
END;
$$;


ALTER FUNCTION "public"."add_credits"("p_user_id" "uuid", "p_amount" integer, "p_type" "text", "p_description" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_event_media"("p_event_id" "uuid", "p_media_url" "text", "p_media_type" "text" DEFAULT 'gallery'::"text", "p_title" "text" DEFAULT NULL::"text", "p_description" "text" DEFAULT NULL::"text", "p_thumbnail_url" "text" DEFAULT NULL::"text", "p_duration_seconds" integer DEFAULT NULL::integer, "p_is_featured" boolean DEFAULT false) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_can_add BOOLEAN := false;
    v_next_order INTEGER;
    v_new_id UUID;
BEGIN
    -- Check if user is organizer or has role
    SELECT EXISTS (
        SELECT 1 FROM public.events WHERE id = p_event_id AND organizer_id = v_user_id
    ) OR EXISTS (
        SELECT 1 FROM public.event_roles 
        WHERE event_id = p_event_id 
        AND user_id = v_user_id 
        AND role IN ('chairman', 'coordinator', 'organizer')
    ) INTO v_can_add;

    IF NOT v_can_add THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized to add media');
    END IF;

    -- Get next display order
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_next_order
    FROM public.event_media
    WHERE event_id = p_event_id;

    -- Insert the media
    INSERT INTO public.event_media (
        event_id,
        media_url,
        media_type,
        title,
        description,
        thumbnail_url,
        duration_seconds,
        is_featured,
        display_order,
        uploaded_by
    ) VALUES (
        p_event_id,
        p_media_url,
        p_media_type,
        p_title,
        p_description,
        p_thumbnail_url,
        p_duration_seconds,
        p_is_featured,
        v_next_order,
        v_user_id
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object(
        'success', true,
        'media_id', v_new_id,
        'display_order', v_next_order
    );
END;
$$;


ALTER FUNCTION "public"."add_event_media"("p_event_id" "uuid", "p_media_url" "text", "p_media_type" "text", "p_title" "text", "p_description" "text", "p_thumbnail_url" "text", "p_duration_seconds" integer, "p_is_featured" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_message"("p_conversation_id" "uuid", "p_user_id" "uuid", "p_role" "text", "p_content" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_message_id UUID;
BEGIN
    -- Insert the message
    INSERT INTO public.chat_messages (
        conversation_id,
        user_id,
        role,
        content
    )
    VALUES (
        p_conversation_id,
        p_user_id,
        p_role,
        p_content
    )
    RETURNING id INTO v_message_id;
    
    -- Update the conversation
    UPDATE public.chat_conversations
    SET 
        message_count = message_count + 1,
        last_message_at = NOW(),
        updated_at = NOW()
    WHERE id = p_conversation_id;
    
    RETURN v_message_id;
END;
$$;


ALTER FUNCTION "public"."add_message"("p_conversation_id" "uuid", "p_user_id" "uuid", "p_role" "text", "p_content" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_portfolio_item"("p_content_type" "text", "p_title" "text", "p_description" "text" DEFAULT NULL::"text", "p_image_url" "text" DEFAULT NULL::"text", "p_link_url" "text" DEFAULT NULL::"text", "p_link_title" "text" DEFAULT NULL::"text", "p_tags" "text"[] DEFAULT NULL::"text"[], "p_additional_images" "text"[] DEFAULT NULL::"text"[]) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_item_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    INSERT INTO public.portfolio_items (
        user_id, content_type, title, description, image_url, 
        link_url, link_title, tags, additional_images
    ) VALUES (
        v_user_id, p_content_type, p_title, p_description, p_image_url, 
        p_link_url, p_link_title, COALESCE(p_tags, ARRAY[]::TEXT[]), 
        COALESCE(p_additional_images, ARRAY[]::TEXT[])
    )
    RETURNING id INTO v_item_id;
    
    RETURN jsonb_build_object('success', true, 'item_id', v_item_id);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."add_portfolio_item"("p_content_type" "text", "p_title" "text", "p_description" "text", "p_image_url" "text", "p_link_url" "text", "p_link_title" "text", "p_tags" "text"[], "p_additional_images" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_sample_connections"("user_uuid" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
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
$$;


ALTER FUNCTION "public"."add_sample_connections"("user_uuid" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."add_sample_connections"("user_uuid" "uuid") IS 'Adds 5 sample connections for testing the network features';



CREATE OR REPLACE FUNCTION "public"."apply_to_event_v2"("p_event_id" "uuid", "p_message" "text" DEFAULT NULL::"text", "p_answers" "jsonb" DEFAULT '{}'::"jsonb", "p_payment_id" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing_app RECORD;
    v_current_count INTEGER;
    v_waitlist_count INTEGER;
    v_new_status TEXT;
    v_entry_pass TEXT;
    v_waitlist_position INTEGER;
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
    
    -- Check event status
    IF v_event.status != 'published' THEN
        RETURN json_build_object('success', false, 'error', 'Event is not accepting registrations');
    END IF;
    
    -- Check if event has started (no registration after start)
    IF v_event.start_date <= NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration closed - Event has already started');
    END IF;
    
    -- Check registration window
    IF v_event.registration_start_date IS NOT NULL AND v_event.registration_start_date > NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration has not started yet');
    END IF;
    
    IF v_event.registration_end_date IS NOT NULL AND v_event.registration_end_date < NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration deadline has passed');
    END IF;
    
    IF v_event.registration_deadline IS NOT NULL AND v_event.registration_deadline < NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Registration deadline has passed');
    END IF;
    
    -- Check for existing application
    SELECT * INTO v_existing_app
    FROM public.event_applications
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing_app IS NOT NULL THEN
        IF v_existing_app.status = 'cancelled' THEN
            -- Allow re-registration if previously cancelled
            NULL;
        ELSE
            RETURN json_build_object('success', false, 'error', 'Already applied to this event');
        END IF;
    END IF;
    
    -- Check capacity
    SELECT COUNT(*) INTO v_current_count
    FROM public.event_applications
    WHERE event_id = p_event_id AND status IN ('approved', 'pending');
    
    -- Determine status
    IF v_event.max_attendees IS NOT NULL AND v_current_count >= v_event.max_attendees THEN
        IF v_event.enable_waitlist THEN
            -- Add to waitlist
            SELECT COALESCE(MAX(waitlist_position), 0) + 1 INTO v_waitlist_position
            FROM public.event_applications
            WHERE event_id = p_event_id AND status = 'waitlisted';
            
            IF v_event.waitlist_limit IS NOT NULL AND v_waitlist_position > v_event.waitlist_limit THEN
                RETURN json_build_object('success', false, 'error', 'Event and waitlist are full');
            END IF;
            
            v_new_status := 'waitlisted';
        ELSE
            RETURN json_build_object('success', false, 'error', 'Event is full');
        END IF;
    ELSIF v_event.is_paid AND (p_payment_id IS NULL OR p_payment_id = '') THEN
        -- Paid event but no payment - mark as pending payment
        v_new_status := 'pending';
    ELSIF v_event.auto_approve AND NOT v_event.requires_approval THEN
        v_new_status := 'approved';
        v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::TEXT || p_event_id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    ELSE
        v_new_status := 'pending';
    END IF;
    
    -- Insert or update application
    IF v_existing_app IS NOT NULL THEN
        UPDATE public.event_applications
        SET status = v_new_status,
            message = p_message,
            answers = p_answers,
            entry_pass_code = v_entry_pass,
            entry_pass_generated_at = CASE WHEN v_entry_pass IS NOT NULL THEN NOW() ELSE NULL END,
            payment_status = CASE WHEN v_event.is_paid THEN 'pending' ELSE 'not_required' END,
            payment_id = p_payment_id,
            waitlist_position = v_waitlist_position,
            cancelled_at = NULL,
            cancellation_reason = NULL,
            updated_at = NOW()
        WHERE id = v_existing_app.id;
    ELSE
        INSERT INTO public.event_applications (
            event_id, user_id, status, message, answers,
            entry_pass_code, entry_pass_generated_at,
            payment_status, payment_id, payment_amount,
            waitlist_position
        ) VALUES (
            p_event_id, v_user_id, v_new_status, p_message, p_answers,
            v_entry_pass, CASE WHEN v_entry_pass IS NOT NULL THEN NOW() ELSE NULL END,
            CASE WHEN v_event.is_paid THEN 'pending' ELSE 'not_required' END,
            p_payment_id,
            CASE WHEN v_event.is_paid THEN v_event.ticket_price ELSE NULL END,
            v_waitlist_position
        );
    END IF;
    
    -- Update attendee count
    IF v_new_status = 'approved' THEN
        UPDATE public.events
        SET current_attendees = COALESCE(current_attendees, 0) + 1
        WHERE id = p_event_id;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'status', v_new_status,
        'entry_pass', v_entry_pass,
        'waitlist_position', v_waitlist_position,
        'payment_required', v_event.is_paid AND v_new_status = 'pending'
    );
END;
$$;


ALTER FUNCTION "public"."apply_to_event_v2"("p_event_id" "uuid", "p_message" "text", "p_answers" "jsonb", "p_payment_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."assign_event_role"("p_event_id" "uuid", "p_target_user_id" "uuid", "p_role" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_user_id UUID;
    v_user_role TEXT;
    v_role_hierarchy JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Define role hierarchy (higher number = more power)
    v_role_hierarchy := '{"participant": 1, "volunteer": 2, "organizer": 3, "coordinator": 4, "chairman": 5}'::jsonb;
    
    -- Get current user's role
    v_user_role := public.get_event_role(p_event_id);
    
    IF v_user_role IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'You are not part of this event');
    END IF;
    
    -- Check if user can assign this role (must have higher or equal role)
    IF (v_role_hierarchy->>v_user_role)::int < (v_role_hierarchy->>p_role)::int THEN
        RETURN jsonb_build_object('success', false, 'error', 'You cannot assign a role higher than yours');
    END IF;
    
    -- Only chairman and coordinator can assign roles
    IF v_user_role NOT IN ('chairman', 'coordinator') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only chairman and coordinators can assign roles');
    END IF;
    
    -- Check if target user has applied for the event
    IF NOT EXISTS(
        SELECT 1 FROM public.event_applications
        WHERE event_id = p_event_id AND user_id = p_target_user_id
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'User must be registered for the event first');
    END IF;
    
    -- Insert or update role
    INSERT INTO public.event_roles (event_id, user_id, role, assigned_by)
    VALUES (p_event_id, p_target_user_id, p_role, v_user_id)
    ON CONFLICT (event_id, user_id) 
    DO UPDATE SET role = p_role, assigned_by = v_user_id, updated_at = NOW();
    
    -- Notify user about role assignment
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    SELECT 
        p_target_user_id,
        'Role Assigned! 🎉',
        'You have been assigned as ' || INITCAP(p_role) || ' for event: ' || e.title,
        'event_role',
        v_user_id
    FROM public.events e WHERE e.id = p_event_id;
    
    RETURN jsonb_build_object('success', true, 'message', 'Role assigned successfully');
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."assign_event_role"("p_event_id" "uuid", "p_target_user_id" "uuid", "p_role" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."auto_create_event_chairman"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    -- Automatically add event creator as chairman
    INSERT INTO public.event_staff (event_id, user_id, role, status, responded_at)
    VALUES (NEW.id, NEW.organizer_id, 'chairman', 'accepted', NOW())
    ON CONFLICT (event_id, user_id) DO NOTHING;
    
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."auto_create_event_chairman"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_manage_event"("p_event_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_is_owner BOOLEAN;
    v_staff_role TEXT;
    v_can_manage BOOLEAN := false;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'can_manage', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check if user is the event owner
    SELECT EXISTS(
        SELECT 1 FROM events WHERE id = p_event_id AND organizer_id = v_user_id
    ) INTO v_is_owner;
    
    IF v_is_owner THEN
        RETURN jsonb_build_object(
            'success', true,
            'can_manage', true,
            'role', 'owner',
            'permissions', ARRAY['all']
        );
    END IF;
    
    -- Check staff role
    SELECT role INTO v_staff_role
    FROM event_staff
    WHERE event_id = p_event_id 
      AND user_id = v_user_id 
      AND status = 'accepted';
    
    IF v_staff_role IS NOT NULL THEN
        v_can_manage := v_staff_role IN ('chairman', 'coordinator');
        
        RETURN jsonb_build_object(
            'success', true,
            'can_manage', v_can_manage,
            'role', v_staff_role,
            'permissions', CASE v_staff_role
                WHEN 'chairman' THEN ARRAY['all']
                WHEN 'coordinator' THEN ARRAY['scan', 'approve', 'edit']
                WHEN 'organizer' THEN ARRAY['scan']
                WHEN 'volunteer' THEN ARRAY['scan']
                ELSE ARRAY[]::TEXT[]
            END
        );
    END IF;
    
    RETURN jsonb_build_object(
        'success', true,
        'can_manage', false,
        'role', null,
        'permissions', ARRAY[]::TEXT[]
    );
END;
$$;


ALTER FUNCTION "public"."can_manage_event"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cancel_event_and_notify"("p_event_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_event_title TEXT;
    v_is_owner BOOLEAN;
    v_is_chairman BOOLEAN;
    v_attendee RECORD;
    v_notification_count INT := 0;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get event details
    SELECT title INTO v_event_title
    FROM events
    WHERE id = p_event_id;
    
    IF v_event_title IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Check if user is owner
    SELECT EXISTS(
        SELECT 1 FROM events WHERE id = p_event_id AND organizer_id = v_user_id
    ) INTO v_is_owner;
    
    -- Check if user is chairman
    SELECT EXISTS(
        SELECT 1 FROM event_roles 
        WHERE event_id = p_event_id 
          AND user_id = v_user_id 
          AND role = 'chairman'
    ) INTO v_is_chairman;
    
    -- Only owner or chairman can cancel
    IF NOT (v_is_owner OR v_is_chairman) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized to cancel this event');
    END IF;
    
    -- Update event status
    UPDATE events
    SET 
        status = 'cancelled',
        cancelled_at = NOW(),
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Notify all registered attendees
    FOR v_attendee IN 
        SELECT DISTINCT user_id 
        FROM event_applications 
        WHERE event_id = p_event_id 
          AND status IN ('approved', 'pending', 'waitlisted')
    LOOP
        -- Check if notifications table has the necessary columns
        BEGIN
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                data,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" has been cancelled.',
                jsonb_build_object('event_id', p_event_id, 'event_title', v_event_title),
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        EXCEPTION WHEN undefined_column THEN
            -- If 'data' column doesn't exist, insert without it
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" has been cancelled.',
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        END;
    END LOOP;
    
    -- Notify all staff members
    FOR v_attendee IN 
        SELECT DISTINCT user_id 
        FROM event_roles 
        WHERE event_id = p_event_id 
          AND user_id != v_user_id
    LOOP
        BEGIN
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                data,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" you were managing has been cancelled.',
                jsonb_build_object('event_id', p_event_id, 'event_title', v_event_title),
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        EXCEPTION WHEN undefined_column THEN
            INSERT INTO notifications (
                user_id,
                type,
                title,
                body,
                created_at
            ) VALUES (
                v_attendee.user_id,
                'event_cancelled',
                'Event Cancelled',
                'The event "' || v_event_title || '" you were managing has been cancelled.',
                NOW()
            );
            v_notification_count := v_notification_count + 1;
        END;
    END LOOP;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Event cancelled successfully',
        'notifications_sent', v_notification_count
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$;


ALTER FUNCTION "public"."cancel_event_and_notify"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cancel_event_registration"("p_application_id" "uuid", "p_reason" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_application RECORD;
    v_event RECORD;
    v_can_cancel BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    
    -- Get application
    SELECT * INTO v_application
    FROM public.event_applications
    WHERE id = p_application_id;
    
    IF v_application IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Application not found');
    END IF;
    
    -- Check ownership
    IF v_application.user_id != v_user_id THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    -- Get event
    SELECT * INTO v_event
    FROM public.events
    WHERE id = v_application.event_id;
    
    -- Check if event has started
    IF v_event.start_date <= NOW() THEN
        RETURN json_build_object('success', false, 'error', 'Cannot cancel after event has started');
    END IF;
    
    -- Update application
    UPDATE public.event_applications
    SET status = 'cancelled',
        cancellation_reason = p_reason,
        cancelled_at = NOW(),
        cancelled_by = v_user_id,
        updated_at = NOW()
    WHERE id = p_application_id;
    
    -- Update attendee count
    IF v_application.status = 'approved' THEN
        UPDATE public.events
        SET current_attendees = GREATEST(0, COALESCE(current_attendees, 0) - 1)
        WHERE id = v_application.event_id;
        
        -- Promote from waitlist if applicable
        PERFORM public.promote_from_waitlist(v_application.event_id);
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'refund_eligible', v_application.payment_status = 'completed'
    );
END;
$$;


ALTER FUNCTION "public"."cancel_event_registration"("p_application_id" "uuid", "p_reason" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_paid_event_registration"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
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
$$;


ALTER FUNCTION "public"."check_paid_event_registration"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_registration_status"("p_event_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_registration RECORD;
    v_current_count INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('can_register', false, 'reason', 'EVENT_NOT_FOUND');
    END IF;
    
    -- Check if already registered
    SELECT * INTO v_registration 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND user_id = v_user_id AND status != 'cancelled';
    
    IF v_registration IS NOT NULL THEN
        RETURN json_build_object(
            'can_register', false,
            'reason', 'ALREADY_REGISTERED',
            'is_registered', true,
            'ticket', json_build_object(
                'id', v_registration.id,
                'status', v_registration.status,
                'entry_pass', v_registration.entry_pass_code
            )
        );
    END IF;
    
    -- Check if event ended
    IF v_event.end_date < NOW() THEN
        RETURN json_build_object('can_register', false, 'reason', 'EVENT_ENDED');
    END IF;
    
    -- Check registration window
    IF v_event.registration_end_date IS NOT NULL AND NOW() > v_event.registration_end_date THEN
        RETURN json_build_object('can_register', false, 'reason', 'REGISTRATION_CLOSED');
    END IF;
    
    -- Check capacity
    SELECT COUNT(*) INTO v_current_count 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND status IN ('approved', 'pending');
    
    IF v_event.max_attendees IS NOT NULL AND v_current_count >= v_event.max_attendees THEN
        RETURN json_build_object('can_register', false, 'reason', 'EVENT_FULL');
    END IF;
    
    RETURN json_build_object(
        'can_register', true,
        'is_paid', v_event.is_paid OR v_event.event_type = 'paid',
        'price', v_event.price,
        'currency', v_event.currency,
        'spots_left', CASE 
            WHEN v_event.max_attendees IS NULL THEN NULL
            ELSE v_event.max_attendees - v_current_count
        END
    );
END;
$$;


ALTER FUNCTION "public"."check_registration_status"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."compute_event_status"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_cancelled" boolean DEFAULT false) RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    AS $$
    SELECT CASE
        WHEN p_cancelled THEN 'cancelled'
        WHEN NOW() > p_end_date THEN 'completed'
        WHEN NOW() >= p_start_date AND NOW() <= p_end_date THEN 'ongoing'
        ELSE 'upcoming'
    END;
$$;


ALTER FUNCTION "public"."compute_event_status"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_cancelled" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."confirm_event_payment"("p_application_id" "uuid", "p_payment_id" "text", "p_payment_amount" numeric DEFAULT NULL::numeric) RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_application RECORD;
    v_event RECORD;
    v_entry_pass TEXT;
BEGIN
    -- Get application
    SELECT * INTO v_application
    FROM public.event_applications
    WHERE id = p_application_id;
    
    IF v_application IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Application not found');
    END IF;
    
    -- Get event
    SELECT * INTO v_event
    FROM public.events
    WHERE id = v_application.event_id;
    
    -- Generate entry pass
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_application.user_id::TEXT || v_application.event_id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    
    -- Update application
    UPDATE public.event_applications
    SET status = CASE 
            WHEN v_event.requires_approval THEN 'pending'
            ELSE 'approved'
        END,
        payment_status = 'completed',
        payment_id = p_payment_id,
        payment_amount = COALESCE(p_payment_amount, v_event.ticket_price),
        payment_date = NOW(),
        entry_pass_code = v_entry_pass,
        entry_pass_generated_at = NOW(),
        updated_at = NOW()
    WHERE id = p_application_id;
    
    -- Update attendee count if approved
    IF NOT v_event.requires_approval THEN
        UPDATE public.events
        SET current_attendees = COALESCE(current_attendees, 0) + 1
        WHERE id = v_application.event_id;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'status', CASE WHEN v_event.requires_approval THEN 'pending' ELSE 'approved' END,
        'entry_pass', v_entry_pass
    );
END;
$$;


ALTER FUNCTION "public"."confirm_event_payment"("p_application_id" "uuid", "p_payment_id" "text", "p_payment_amount" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."connect_user_to_others"("target_user_uuid" "uuid") RETURNS TABLE("connected_to" "text", "status" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."connect_user_to_others"("target_user_uuid" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."connect_user_to_others"("target_user_uuid" "uuid") IS 'Connects a user to all other real users for testing network features';



CREATE OR REPLACE FUNCTION "public"."create_connection"("target_user_id" "uuid", "connection_method" "text" DEFAULT 'qr'::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    current_user_id UUID;
    existing_connection UUID;
    new_connection_id UUID;
    result JSONB;
BEGIN
    -- Get current user
    current_user_id := auth.uid();
    
    IF current_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    IF current_user_id = target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot connect with yourself');
    END IF;
    
    -- Check if connection already exists
    SELECT id INTO existing_connection
    FROM public.connections
    WHERE user_id = current_user_id AND connected_user_id = target_user_id;
    
    IF existing_connection IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already connected', 'connection_id', existing_connection);
    END IF;
    
    -- Create bi-directional connection
    -- First direction: current user -> target user
    INSERT INTO public.connections (user_id, connected_user_id, connected_via)
    VALUES (current_user_id, target_user_id, connection_method)
    RETURNING id INTO new_connection_id;
    
    -- Second direction: target user -> current user
    INSERT INTO public.connections (user_id, connected_user_id, connected_via)
    VALUES (target_user_id, current_user_id, connection_method);
    
    -- Update connection counts for both users
    UPDATE public.profiles
    SET connection_count = COALESCE(connection_count, 0) + 1
    WHERE id IN (current_user_id, target_user_id);
    
    -- Create notification for target user
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        target_user_id,
        'New Connection! 🤝',
        'Someone just connected with you!',
        'connection_accepted',
        current_user_id
    );
    
    RETURN jsonb_build_object(
        'success', true, 
        'connection_id', new_connection_id,
        'message', 'Connection created successfully'
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."create_connection"("target_user_id" "uuid", "connection_method" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_event_payment_order"("p_event_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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


ALTER FUNCTION "public"."create_event_payment_order"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."delete_portfolio_item"("p_item_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    DELETE FROM public.portfolio_items 
    WHERE id = p_item_id AND user_id = v_user_id;
    
    IF FOUND THEN
        RETURN jsonb_build_object('success', true);
    ELSE
        RETURN jsonb_build_object('success', false, 'error', 'Item not found or unauthorized');
    END IF;
END;
$$;


ALTER FUNCTION "public"."delete_portfolio_item"("p_item_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."disconnect_connection"("p_connection_user_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Delete both directions of the connection
    DELETE FROM public.connections 
    WHERE (user_id = v_user_id AND connected_user_id = p_connection_user_id)
       OR (user_id = p_connection_user_id AND connected_user_id = v_user_id);
    
    -- Decrement connection counts
    UPDATE public.profiles
    SET connection_count = GREATEST(0, COALESCE(connection_count, 0) - 1)
    WHERE id IN (v_user_id, p_connection_user_id);
    
    RETURN jsonb_build_object('success', true, 'message', 'Disconnected successfully');
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."disconnect_connection"("p_connection_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."disconnect_user"("target_user_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_deleted INTEGER;
BEGIN
    -- Delete both directions
    DELETE FROM public.connections
    WHERE (user_id = v_current_user AND connected_user_id = target_user_id)
       OR (user_id = target_user_id AND connected_user_id = v_current_user);

    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    IF v_deleted > 0 THEN
        -- Update counts
        UPDATE public.profiles SET connection_count = GREATEST(COALESCE(connection_count, 0) - 1, 0) WHERE id = v_current_user;
        UPDATE public.profiles SET connection_count = GREATEST(COALESCE(connection_count, 0) - 1, 0) WHERE id = target_user_id;

        -- Clear any pending requests too
        DELETE FROM public.connection_requests
        WHERE (sender_id = v_current_user AND receiver_id = target_user_id)
           OR (sender_id = target_user_id AND receiver_id = v_current_user);
    END IF;

    RETURN jsonb_build_object('success', true, 'removed', v_deleted > 0);
END;
$$;


ALTER FUNCTION "public"."disconnect_user"("target_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_custom_nex_id"() RETURNS "text"
    LANGUAGE "plpgsql"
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


ALTER FUNCTION "public"."generate_custom_nex_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_nex_id"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- Only assign if not already present
    IF NEW.nex_id IS NULL THEN
        NEW.nex_id := 'NEX-' || nextval('nex_id_seq');
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."generate_nex_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_connection_status"("target_user_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_connection RECORD;
    v_request RECORD;
BEGIN
    -- Check for accepted connection
    SELECT id, status, connected_via, created_at INTO v_connection
    FROM public.connections
    WHERE user_id = v_current_user
    AND connected_user_id = target_user_id
    AND status = 'accepted'
    LIMIT 1;

    IF v_connection IS NOT NULL THEN
        RETURN jsonb_build_object(
            'status', 'connected',
            'connection_id', v_connection.id,
            'connected_via', v_connection.connected_via,
            'connected_at', v_connection.created_at
        );
    END IF;

    -- Check for pending request sent by me
    SELECT id INTO v_request
    FROM public.connection_requests
    WHERE sender_id = v_current_user
    AND receiver_id = target_user_id
    AND status = 'pending';

    IF v_request IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'pending_sent', 'request_id', v_request.id);
    END IF;

    -- Check for pending request received
    SELECT id INTO v_request
    FROM public.connection_requests
    WHERE sender_id = target_user_id
    AND receiver_id = v_current_user
    AND status = 'pending';

    IF v_request IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'pending_received', 'request_id', v_request.id);
    END IF;

    -- Not connected
    RETURN jsonb_build_object('status', 'not_connected');
END;
$$;


ALTER FUNCTION "public"."get_connection_status"("target_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_connection_status_bidirectional"("val_my_id" "uuid", "val_their_id" "uuid") RETURNS TABLE("status" "text", "direction" "text", "connection_id" "uuid", "request_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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


ALTER FUNCTION "public"."get_connection_status_bidirectional"("val_my_id" "uuid", "val_their_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_connections_at_event"("p_event_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_user_id UUID;
    v_connections JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get connections who are also attending this event
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', p.id,
            'name', p.full_name,
            'avatar', p.avatar_url,
            'title', p.job_title,
            'status', ea.status
        )
    ), '[]') INTO v_connections
    FROM public.connections c
    JOIN public.profiles p ON p.id = c.connected_user_id
    JOIN public.event_applications ea ON ea.user_id = c.connected_user_id AND ea.event_id = p_event_id
    WHERE c.user_id = v_user_id;
    
    RETURN jsonb_build_object('success', true, 'connections', v_connections);
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."get_connections_at_event"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_analytics"("p_event_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."get_event_analytics"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_applications"("p_event_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_applications JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check if user is the event organizer
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    IF v_event.organizer_id != v_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only event organizer can view applications');
    END IF;
    
    -- Get all applications with user info
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', ea.id,
            'status', ea.status,
            'message', ea.message,
            'applied_at', ea.applied_at,
            'checked_in_at', ea.checked_in_at,
            'entry_pass_code', ea.entry_pass_code,
            'user', jsonb_build_object(
                'id', p.id,
                'name', p.full_name,
                'avatar', p.avatar_url,
                'title', p.job_title,
                'company', p.company_name,
                'email', p.email
            )
        ) ORDER BY ea.applied_at DESC
    ), '[]') INTO v_applications
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'total', (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id),
        'approved', (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id AND status = 'approved'),
        'checked_in', (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id AND status = 'checked_in'),
        'applications', v_applications
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."get_event_applications"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_attendees"("p_event_id" "uuid", "p_status" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."get_event_attendees"("p_event_id" "uuid", "p_status" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_details"("p_event_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_result JSON;
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    SELECT json_build_object(
        'event', (SELECT row_to_json(e.*) FROM public.events e WHERE e.id = p_event_id),
        'organizer', (
            SELECT json_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'headline', p.headline)
            FROM public.events e JOIN public.profiles p ON e.organizer_id = p.id WHERE e.id = p_event_id
        ),
        'my_role', (SELECT er.role FROM public.event_roles er WHERE er.event_id = p_event_id AND er.user_id = v_user_id LIMIT 1),
        'is_registered', EXISTS(SELECT 1 FROM public.event_applications ea WHERE ea.event_id = p_event_id AND ea.user_id = v_user_id AND ea.status = 'approved'),
        'my_application', (
            SELECT json_build_object('id', ea.id, 'status', ea.status, 'entry_pass', ea.entry_pass, 'scanned_at', ea.scanned_at)
            FROM public.event_applications ea WHERE ea.event_id = p_event_id AND ea.user_id = v_user_id LIMIT 1
        ),
        'stats', (
            SELECT json_build_object(
                'total_registered', COUNT(*) FILTER (WHERE status = 'approved'),
                'total_pending', COUNT(*) FILTER (WHERE status = 'pending'),
                'spots_left', GREATEST(0, COALESCE((SELECT max_attendees FROM public.events WHERE id = p_event_id), 0) - COUNT(*) FILTER (WHERE status = 'approved'))
            )
            FROM public.event_applications WHERE event_id = p_event_id
        ),
        'media', (
            SELECT json_build_object(
                'poster', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title)) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'poster'), '[]'::json),
                'gallery', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title, 'is_featured', is_featured) ORDER BY is_featured DESC) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'gallery'), '[]'::json),
                'videos', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title, 'thumbnail', thumbnail_url)) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'video'), '[]'::json),
                'previous_photos', COALESCE((SELECT json_agg(json_build_object('id', id, 'url', media_url, 'title', title)) FROM public.event_media WHERE event_id = p_event_id AND media_type = 'previous_photo'), '[]'::json)
            )
        ),
        'staff', COALESCE((
            SELECT json_agg(json_build_object('user_id', er.user_id, 'role', er.role, 'name', p.full_name, 'avatar', p.avatar_url))
            FROM public.event_roles er JOIN public.profiles p ON er.user_id = p.id WHERE er.event_id = p_event_id
        ), '[]'::json)
    ) INTO v_result;
    
    RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."get_event_details"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_media"("p_event_id" "uuid", "p_media_type" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', em.id,
            'url', em.media_url,
            'thumbnail', em.thumbnail_url,
            'type', em.media_type,
            'title', em.title,
            'description', em.description,
            'duration', em.duration_seconds,
            'is_featured', em.is_featured,
            'view_count', em.view_count,
            'created_at', em.created_at
        ) ORDER BY em.is_featured DESC, em.display_order ASC
    ), '[]') INTO v_result
    FROM public.event_media em
    WHERE em.event_id = p_event_id
    AND em.is_visible = true
    AND (p_media_type IS NULL OR em.media_type = p_media_type);
    
    RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."get_event_media"("p_event_id" "uuid", "p_media_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_permissions"("p_event_id" "uuid", "p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS json
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    AS $$
DECLARE
    v_role TEXT;
BEGIN
    v_role := public.get_user_event_role(p_event_id, p_user_id);
    
    IF v_role IS NULL THEN
        RETURN json_build_object(
            'has_role', false,
            'role', null,
            'can_approve_requests', false,
            'can_scan_tickets', false,
            'can_manage_staff', false,
            'can_edit_event', false,
            'can_cancel_event', false,
            'can_view_analytics', false
        );
    END IF;
    
    RETURN json_build_object(
        'has_role', true,
        'role', v_role,
        -- Chairman: All permissions
        -- Coordinator: Approve, Scan, Edit
        -- Organizer/Volunteer: Scan only
        'can_approve_requests', v_role IN ('chairman', 'coordinator'),
        'can_scan_tickets', true, -- All roles can scan
        'can_manage_staff', v_role = 'chairman',
        'can_edit_event', v_role IN ('chairman', 'coordinator'),
        'can_cancel_event', v_role = 'chairman',
        'can_view_analytics', v_role IN ('chairman', 'coordinator')
    );
END;
$$;


ALTER FUNCTION "public"."get_event_permissions"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_registration_status"("p_event_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_event RECORD;
    v_now TIMESTAMP WITH TIME ZONE := NOW();
    v_status TEXT;
    v_reason TEXT;
    v_spots_left INTEGER;
    v_waitlist_count INTEGER;
BEGIN
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('can_register', false, 'reason', 'Event not found');
    END IF;
    
    -- Check various conditions
    IF v_event.status != 'published' THEN
        RETURN json_build_object('can_register', false, 'reason', 'Event is ' || v_event.status);
    END IF;
    
    IF v_event.start_date <= v_now THEN
        RETURN json_build_object('can_register', false, 'reason', 'Event has started');
    END IF;
    
    IF v_event.end_date <= v_now THEN
        RETURN json_build_object('can_register', false, 'reason', 'Event has ended');
    END IF;
    
    IF v_event.registration_start_date IS NOT NULL AND v_event.registration_start_date > v_now THEN
        RETURN json_build_object(
            'can_register', false, 
            'reason', 'Registration opens on ' || to_char(v_event.registration_start_date, 'Mon DD, YYYY'),
            'opens_at', v_event.registration_start_date
        );
    END IF;
    
    IF v_event.registration_end_date IS NOT NULL AND v_event.registration_end_date < v_now THEN
        RETURN json_build_object('can_register', false, 'reason', 'Registration closed');
    END IF;
    
    IF v_event.registration_deadline IS NOT NULL AND v_event.registration_deadline < v_now THEN
        RETURN json_build_object('can_register', false, 'reason', 'Registration deadline passed');
    END IF;
    
    -- Calculate spots
    v_spots_left := CASE 
        WHEN v_event.max_attendees IS NULL THEN NULL
        ELSE GREATEST(0, v_event.max_attendees - COALESCE(v_event.current_attendees, 0))
    END;
    
    SELECT COUNT(*) INTO v_waitlist_count
    FROM public.event_applications
    WHERE event_id = p_event_id AND status = 'waitlisted';
    
    IF v_spots_left IS NOT NULL AND v_spots_left = 0 THEN
        IF v_event.enable_waitlist THEN
            RETURN json_build_object(
                'can_register', true,
                'is_waitlist', true,
                'waitlist_count', v_waitlist_count,
                'is_paid', v_event.is_paid,
                'price', v_event.ticket_price,
                'currency', v_event.currency
            );
        ELSE
            RETURN json_build_object('can_register', false, 'reason', 'Event is full');
        END IF;
    END IF;
    
    RETURN json_build_object(
        'can_register', true,
        'is_waitlist', false,
        'spots_left', v_spots_left,
        'is_paid', v_event.is_paid,
        'price', v_event.ticket_price,
        'currency', v_event.currency,
        'requires_approval', v_event.requires_approval
    );
END;
$$;


ALTER FUNCTION "public"."get_event_registration_status"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_role"("p_event_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_user_id UUID;
    v_role TEXT;
    v_is_organizer BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN NULL;
    END IF;
    
    -- Check if user is the event organizer (automatic chairman)
    SELECT EXISTS(
        SELECT 1 FROM public.events 
        WHERE id = p_event_id AND organizer_id = v_user_id
    ) INTO v_is_organizer;
    
    IF v_is_organizer THEN
        RETURN 'chairman';
    END IF;
    
    -- Check assigned role
    SELECT role INTO v_role
    FROM public.event_roles
    WHERE event_id = p_event_id AND user_id = v_user_id AND is_active = true;
    
    IF v_role IS NOT NULL THEN
        RETURN v_role;
    END IF;
    
    -- Check if registered as participant
    IF EXISTS(
        SELECT 1 FROM public.event_applications
        WHERE event_id = p_event_id AND user_id = v_user_id AND status IN ('approved', 'checked_in')
    ) THEN
        RETURN 'participant';
    END IF;
    
    RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."get_event_role"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_staff"("p_event_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_staff JSON;
BEGIN
    -- Check if user has access to view staff
    IF NOT public.is_event_staff_member(p_event_id, auth.uid()) THEN
        RETURN json_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    SELECT json_agg(staff_data ORDER BY role_order, created_at)
    INTO v_staff
    FROM (
        SELECT 
            json_build_object(
                'id', es.id,
                'user_id', es.user_id,
                'role', es.role,
                'status', es.status,
                'invited_at', es.invited_at,
                'responded_at', es.responded_at,
                'user', json_build_object(
                    'id', p.id,
                    'full_name', p.full_name,
                    'avatar_url', p.avatar_url,
                    'job_title', p.job_title
                )
            ) as staff_data,
            CASE es.role
                WHEN 'chairman' THEN 1
                WHEN 'coordinator' THEN 2
                WHEN 'organizer' THEN 3
                WHEN 'volunteer' THEN 4
            END as role_order,
            es.created_at
        FROM public.event_staff es
        JOIN public.profiles p ON p.id = es.user_id
        WHERE es.event_id = p_event_id
        
        UNION ALL
        
        -- Include event owner as chairman
        SELECT 
            json_build_object(
                'id', NULL,
                'user_id', e.organizer_id,
                'role', 'chairman',
                'status', 'accepted',
                'invited_at', e.created_at,
                'responded_at', e.created_at,
                'user', json_build_object(
                    'id', p.id,
                    'full_name', p.full_name,
                    'avatar_url', p.avatar_url,
                    'job_title', p.job_title
                ),
                'is_owner', true
            ) as staff_data,
            0 as role_order,
            e.created_at
        FROM public.events e
        JOIN public.profiles p ON p.id = e.organizer_id
        WHERE e.id = p_event_id
        AND NOT EXISTS (
            SELECT 1 FROM public.event_staff 
            WHERE event_id = p_event_id AND user_id = e.organizer_id
        )
    ) sub;
    
    RETURN json_build_object('success', true, 'staff', COALESCE(v_staff, '[]'::json));
END;
$$;


ALTER FUNCTION "public"."get_event_staff"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_staff_roles"() RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_roles JSON;
BEGIN
    v_user_id := auth.uid();
    
    SELECT json_agg(role_data ORDER BY start_date)
    INTO v_roles
    FROM (
        -- Staff roles
        SELECT json_build_object(
            'event_id', e.id,
            'event_title', e.title,
            'event_cover', e.cover_image_url,
            'start_date', e.start_date,
            'role', es.role,
            'status', es.status,
            'is_owner', false,
            'event_status', CASE 
                WHEN e.status = 'cancelled' THEN 'cancelled'
                WHEN NOW() > e.end_date THEN 'completed'
                WHEN NOW() >= e.start_date THEN 'ongoing'
                ELSE 'upcoming'
            END
        ) as role_data,
        e.start_date
        FROM public.event_staff es
        JOIN public.events e ON e.id = es.event_id
        WHERE es.user_id = v_user_id
        AND es.status IN ('accepted', 'pending')
        AND e.status != 'cancelled'
        
        UNION ALL
        
        -- Events I own (as chairman)
        SELECT json_build_object(
            'event_id', e.id,
            'event_title', e.title,
            'event_cover', e.cover_image_url,
            'start_date', e.start_date,
            'role', 'chairman',
            'status', 'accepted',
            'is_owner', true,
            'event_status', CASE 
                WHEN e.status = 'cancelled' THEN 'cancelled'
                WHEN NOW() > e.end_date THEN 'completed'
                WHEN NOW() >= e.start_date THEN 'ongoing'
                ELSE 'upcoming'
            END
        ) as role_data,
        e.start_date
        FROM public.events e
        WHERE e.organizer_id = v_user_id
        AND e.status != 'cancelled'
    ) sub
    WHERE (role_data->>'event_status') IN ('upcoming', 'ongoing');
    
    RETURN json_build_object(
        'success', true,
        'roles', COALESCE(v_roles, '[]'::json),
        'has_active_role', v_roles IS NOT NULL AND json_array_length(v_roles) > 0
    );
END;
$$;


ALTER FUNCTION "public"."get_my_staff_roles"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_tickets"() RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_tickets JSON;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT json_agg(ticket ORDER BY start_date DESC)
    INTO v_tickets
    FROM (
        SELECT json_build_object(
            'ticket_id', ea.id,
            'entry_pass', ea.entry_pass_code,
            'status', ea.status,
            'payment_status', ea.payment_status,
            'registered_at', ea.applied_at,
            'event', json_build_object(
                'id', e.id,
                'title', e.title,
                'cover_image', e.cover_image_url,
                'start_date', e.start_date,
                'end_date', e.end_date,
                'venue_name', e.venue_name,
                'city', e.city,
                'event_type', e.event_type,
                'event_status', CASE 
                    WHEN e.status = 'cancelled' THEN 'cancelled'
                    WHEN NOW() > e.end_date THEN 'completed'
                    WHEN NOW() >= e.start_date THEN 'ongoing'
                    ELSE 'upcoming'
                END,
                'is_paid', e.is_paid,
                'price', e.price
            )
        ) as ticket,
        e.start_date
        FROM public.event_applications ea
        JOIN public.events e ON e.id = ea.event_id
        WHERE ea.user_id = v_user_id
        AND ea.status IN ('approved', 'pending')
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'tickets', COALESCE(v_tickets, '[]'::json)
    );
END;
$$;


ALTER FUNCTION "public"."get_my_tickets"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_notification_preferences"() RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_prefs RECORD;
BEGIN
    SELECT * INTO v_prefs FROM public.notification_preferences WHERE user_id = auth.uid();
    
    IF v_prefs IS NULL THEN
        -- Create default preferences
        INSERT INTO public.notification_preferences (user_id)
        VALUES (auth.uid())
        RETURNING * INTO v_prefs;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'preferences', json_build_object(
            'event_updates', v_prefs.event_updates,
            'event_reminders', v_prefs.event_reminders,
            'event_cancellations', v_prefs.event_cancellations,
            'registration_updates', v_prefs.registration_updates,
            'connection_requests', v_prefs.connection_requests,
            'connection_accepted', v_prefs.connection_accepted,
            'chat_messages', v_prefs.chat_messages,
            'reminder_hours_before', v_prefs.reminder_hours_before,
            'quiet_hours_enabled', v_prefs.quiet_hours_enabled,
            'quiet_hours_start', v_prefs.quiet_hours_start,
            'quiet_hours_end', v_prefs.quiet_hours_end
        )
    );
END;
$$;


ALTER FUNCTION "public"."get_notification_preferences"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_organizer_dashboard"() RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."get_organizer_dashboard"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_payment_history"() RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."get_payment_history"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_pending_staff_invites"() RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_invites JSON;
BEGIN
    SELECT json_agg(invite_data ORDER BY invited_at DESC)
    INTO v_invites
    FROM (
        SELECT json_build_object(
            'id', es.id,
            'event_id', e.id,
            'event_title', e.title,
            'event_cover', e.cover_image_url,
            'event_date', e.start_date,
            'role', es.role,
            'invited_at', es.invited_at,
            'invited_by', json_build_object(
                'id', p.id,
                'full_name', p.full_name,
                'avatar_url', p.avatar_url
            )
        ) as invite_data,
        es.invited_at
        FROM public.event_staff es
        JOIN public.events e ON e.id = es.event_id
        LEFT JOIN public.profiles p ON p.id = es.invited_by
        WHERE es.user_id = auth.uid()
        AND es.status = 'pending'
        AND e.status != 'cancelled'
        AND e.end_date > NOW()
    ) sub;
    
    RETURN json_build_object(
        'success', true,
        'invites', COALESCE(v_invites, '[]'::json)
    );
END;
$$;


ALTER FUNCTION "public"."get_pending_staff_invites"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_event_role"("p_event_id" "uuid", "p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS "text"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
    SELECT COALESCE(
        (SELECT role FROM public.event_staff 
         WHERE event_id = p_event_id AND user_id = p_user_id AND status = 'accepted'),
        (SELECT 'chairman' FROM public.events WHERE id = p_event_id AND organizer_id = p_user_id),
        NULL
    );
$$;


ALTER FUNCTION "public"."get_user_event_role"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_portfolio"("p_user_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_items JSONB;
BEGIN
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', p.id,
                'content_type', p.content_type,
                'title', p.title,
                'description', p.description,
                'image_url', p.image_url,
                'link_url', p.link_url,
                'link_title', p.link_title,
                'additional_images', p.additional_images,
                'tags', p.tags,
                'views_count', p.views_count,
                'is_featured', p.is_featured,
                'created_at', p.created_at
            ) ORDER BY p.is_featured DESC, p.created_at DESC
        ),
        '[]'::jsonb
    ) INTO v_items
    FROM public.portfolio_items p
    WHERE p.user_id = p_user_id 
      AND p.is_visible = true;
    
    RETURN jsonb_build_object(
        'success', true, 
        'items', v_items, 
        'count', jsonb_array_length(v_items)
    );
END;
$$;


ALTER FUNCTION "public"."get_user_portfolio"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_preferences"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_result JSONB;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT jsonb_build_object(
        'success', true,
        'settings', COALESCE(app_settings, '{}'::jsonb),
        'theme', COALESCE(theme_preferences, '{}'::jsonb),
        'updated_at', settings_updated_at
    )
    INTO v_result
    FROM profiles
    WHERE id = v_user_id;
    
    RETURN COALESCE(v_result, jsonb_build_object('success', false, 'error', 'Profile not found'));
END;
$$;


ALTER FUNCTION "public"."get_user_preferences"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_push_tokens"("p_user_id" "uuid") RETURNS TABLE("token" "text", "device_type" "text")
    LANGUAGE "sql" SECURITY DEFINER
    AS $$
    SELECT token, device_type 
    FROM public.push_tokens 
    WHERE user_id = p_user_id AND is_active = true;
$$;


ALTER FUNCTION "public"."get_user_push_tokens"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    -- Create profile
    INSERT INTO public.profiles (
        id, email, full_name, avatar_url, auth_provider
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.email, ''),
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
        COALESCE(NEW.raw_app_meta_data->>'provider', 'email')
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = NOW();
    
    -- Create business card
    INSERT INTO public.business_cards (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    -- Create settings
    INSERT INTO public.user_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    -- Welcome notification
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (NEW.id, 'Welcome to NEX! 🎉', 'Complete your profile to start networking.', 'system');
    
    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE LOG 'handle_new_user error: %', SQLERRM;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_connection_count"("user_id_1" "uuid", "user_id_2" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    UPDATE public.profiles
    SET connection_count = COALESCE(connection_count, 0) + 1
    WHERE id IN (user_id_1, user_id_2);
END;
$$;


ALTER FUNCTION "public"."increment_connection_count"("user_id_1" "uuid", "user_id_2" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_scan_count"("row_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
begin
  update business_cards
  set scan_count = coalesce(scan_count, 0) + 1
  where user_id = row_id;
end;
$$;


ALTER FUNCTION "public"."increment_scan_count"("row_id" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."increment_scan_count"("row_id" "uuid") IS 'Atomically increments the scan_count for a business card. 
Prevents race conditions when multiple users scan the same QR code simultaneously.';



CREATE OR REPLACE FUNCTION "public"."instant_connect"("target_user_id" "uuid", "connection_method" "text" DEFAULT 'qr'::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_existing RECORD;
BEGIN
    -- Validate input
    IF v_current_user IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    IF v_current_user = target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot connect with yourself');
    END IF;

    -- Check if already connected
    SELECT id INTO v_existing
    FROM public.connections
    WHERE (user_id = v_current_user AND connected_user_id = target_user_id)
       OR (user_id = target_user_id AND connected_user_id = v_current_user)
    LIMIT 1;

    IF v_existing IS NOT NULL THEN
        RETURN jsonb_build_object('success', true, 'already_connected', true, 'message', 'Already connected');
    END IF;

    -- Create bidirectional connection (instant approval)
    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (v_current_user, target_user_id, 'accepted', connection_method)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.connections (user_id, connected_user_id, status, connected_via)
    VALUES (target_user_id, v_current_user, 'accepted', connection_method)
    ON CONFLICT DO NOTHING;

    -- Clear any pending requests between them
    DELETE FROM public.connection_requests
    WHERE (sender_id = v_current_user AND receiver_id = target_user_id)
       OR (sender_id = target_user_id AND receiver_id = v_current_user);

    -- Update connection counts
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = v_current_user;
    UPDATE public.profiles SET connection_count = COALESCE(connection_count, 0) + 1 WHERE id = target_user_id;

    -- Create notification for target user
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        target_user_id,
        'New Connection! 🤝',
        'Someone just connected with you via ' || connection_method,
        'connection_accepted',
        v_current_user
    );

    RETURN jsonb_build_object('success', true, 'already_connected', false, 'message', 'Connected successfully');
END;
$$;


ALTER FUNCTION "public"."instant_connect"("target_user_id" "uuid", "connection_method" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."invite_event_staff"("p_event_id" "uuid", "p_user_id" "uuid", "p_role" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_inviter_id UUID;
    v_event RECORD;
    v_invitee RECORD;
    v_existing RECORD;
BEGIN
    v_inviter_id := auth.uid();
    
    -- Check if inviter is chairman
    IF NOT public.is_event_chairman(p_event_id, v_inviter_id) THEN
        RETURN json_build_object('success', false, 'error', 'Only the chairman can invite staff');
    END IF;
    
    -- Validate role
    IF p_role NOT IN ('coordinator', 'organizer', 'volunteer') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid role. Must be coordinator, organizer, or volunteer');
    END IF;
    
    -- Get event details
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    -- Get invitee details
    SELECT * INTO v_invitee FROM public.profiles WHERE id = p_user_id;
    IF v_invitee IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'User not found');
    END IF;
    
    -- Check if already invited/staff
    SELECT * INTO v_existing FROM public.event_staff 
    WHERE event_id = p_event_id AND user_id = p_user_id;
    
    IF v_existing IS NOT NULL THEN
        IF v_existing.status = 'accepted' THEN
            RETURN json_build_object('success', false, 'error', 'User is already staff for this event');
        ELSIF v_existing.status = 'pending' THEN
            RETURN json_build_object('success', false, 'error', 'Invitation already pending');
        END IF;
    END IF;
    
    -- Check if user is a connection of inviter
    IF NOT EXISTS (
        SELECT 1 FROM public.connections 
        WHERE user_id = v_inviter_id AND connected_user_id = p_user_id
    ) THEN
        RETURN json_build_object('success', false, 'error', 'You can only invite your connections');
    END IF;
    
    -- Create or update invitation
    INSERT INTO public.event_staff (event_id, user_id, role, status, invited_by, invited_at)
    VALUES (p_event_id, p_user_id, p_role, 'pending', v_inviter_id, NOW())
    ON CONFLICT (event_id, user_id) 
    DO UPDATE SET 
        role = EXCLUDED.role,
        status = 'pending',
        invited_by = EXCLUDED.invited_by,
        invited_at = NOW(),
        responded_at = NULL;
    
    -- Create notification for invitee
    INSERT INTO public.notifications (
        user_id,
        type,
        title,
        message,
        data,
        is_read
    ) VALUES (
        p_user_id,
        'staff_invite',
        'Event Staff Invitation',
        'You have been invited to be a ' || p_role || ' for "' || v_event.title || '"',
        json_build_object(
            'event_id', p_event_id,
            'event_title', v_event.title,
            'role', p_role,
            'invited_by', v_inviter_id
        )::jsonb,
        false
    );
    
    -- Queue push notification
    PERFORM public.queue_notification(
        p_user_id,
        '📋 Staff Invitation',
        'You''ve been invited to be a ' || INITCAP(p_role) || ' for "' || v_event.title || '"',
        'staff_invite',
        json_build_object('event_id', p_event_id, 'role', p_role)::jsonb,
        p_event_id,
        'event'
    );
    
    RETURN json_build_object(
        'success', true, 
        'message', 'Invitation sent to ' || v_invitee.full_name
    );
END;
$$;


ALTER FUNCTION "public"."invite_event_staff"("p_event_id" "uuid", "p_user_id" "uuid", "p_role" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_event_chairman"("p_event_id" "uuid", "p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_staff
        WHERE event_id = p_event_id 
        AND user_id = p_user_id 
        AND role = 'chairman'
        AND status = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id AND organizer_id = p_user_id
    );
$$;


ALTER FUNCTION "public"."is_event_chairman"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_event_coordinator_or_above"("p_event_id" "uuid", "p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_staff
        WHERE event_id = p_event_id 
        AND user_id = p_user_id 
        AND role IN ('chairman', 'coordinator')
        AND status = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id AND organizer_id = p_user_id
    );
$$;


ALTER FUNCTION "public"."is_event_coordinator_or_above"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_event_organizer"("p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
    SELECT COALESCE(
        (SELECT is_event_organizer OR is_event_host 
         FROM public.profiles 
         WHERE id = p_user_id),
        false
    );
$$;


ALTER FUNCTION "public"."is_event_organizer"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_event_staff"("p_event_id" "uuid", "p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_roles
        WHERE event_id = p_event_id 
        AND user_id = p_user_id
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id 
        AND organizer_id = p_user_id
    );
$$;


ALTER FUNCTION "public"."is_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_event_staff_member"("p_event_id" "uuid", "p_user_id" "uuid" DEFAULT "auth"."uid"()) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_staff
        WHERE event_id = p_event_id 
        AND user_id = p_user_id 
        AND status = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = p_event_id AND organizer_id = p_user_id
    );
$$;


ALTER FUNCTION "public"."is_event_staff_member"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."make_event_host"("p_user_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    UPDATE public.profiles
    SET is_event_host = true, host_verified_at = NOW()
    WHERE id = p_user_id;
    
    RETURN jsonb_build_object('success', true, 'message', 'User is now an event host');
END;
$$;


ALTER FUNCTION "public"."make_event_host"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."mark_event_entry"("p_application_id" "uuid", "p_event_id" "uuid" DEFAULT NULL::"uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."mark_event_entry"("p_application_id" "uuid", "p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."mark_event_exit"("p_application_id" "uuid", "p_event_id" "uuid" DEFAULT NULL::"uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."mark_event_exit"("p_application_id" "uuid", "p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."mark_notifications_read"("p_user_id" "uuid", "p_notification_ids" "uuid"[] DEFAULT NULL::"uuid"[]) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_count INTEGER;
BEGIN
    IF p_notification_ids IS NULL THEN
        -- Mark all unread notifications as read
        UPDATE public.notifications
        SET 
            is_read = true,
            read_at = NOW()
        WHERE user_id = p_user_id
          AND is_read = false;
    ELSE
        -- Mark specific notifications as read
        UPDATE public.notifications
        SET 
            is_read = true,
            read_at = NOW()
        WHERE user_id = p_user_id
          AND id = ANY(p_notification_ids)
          AND is_read = false;
    END IF;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;


ALTER FUNCTION "public"."mark_notifications_read"("p_user_id" "uuid", "p_notification_ids" "uuid"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."promote_from_waitlist"("p_event_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_event RECORD;
    v_current_count INTEGER;
    v_next_waitlist RECORD;
    v_entry_pass TEXT;
BEGIN
    -- Get event
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event.max_attendees IS NULL THEN
        RETURN;
    END IF;
    
    -- Get current approved count
    SELECT COUNT(*) INTO v_current_count
    FROM public.event_applications
    WHERE event_id = p_event_id AND status = 'approved';
    
    -- If there's space, promote from waitlist
    WHILE v_current_count < v_event.max_attendees LOOP
        -- Get next person on waitlist
        SELECT * INTO v_next_waitlist
        FROM public.event_applications
        WHERE event_id = p_event_id
        AND status = 'waitlisted'
        ORDER BY waitlist_position ASC
        LIMIT 1;
        
        EXIT WHEN v_next_waitlist IS NULL;
        
        -- Generate entry pass
        v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_next_waitlist.user_id::TEXT || p_event_id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
        
        -- Promote
        UPDATE public.event_applications
        SET status = 'approved',
            entry_pass_code = v_entry_pass,
            entry_pass_generated_at = NOW(),
            promoted_from_waitlist_at = NOW(),
            waitlist_position = NULL,
            updated_at = NOW()
        WHERE id = v_next_waitlist.id;
        
        -- Update count
        UPDATE public.events
        SET current_attendees = COALESCE(current_attendees, 0) + 1
        WHERE id = p_event_id;
        
        v_current_count := v_current_count + 1;
        
        -- TODO: Send notification to promoted user
    END LOOP;
    
    -- Reorder remaining waitlist
    WITH ordered AS (
        SELECT id, ROW_NUMBER() OVER (ORDER BY waitlist_position) as new_position
        FROM public.event_applications
        WHERE event_id = p_event_id AND status = 'waitlisted'
    )
    UPDATE public.event_applications ea
    SET waitlist_position = ordered.new_position
    FROM ordered
    WHERE ea.id = ordered.id;
END;
$$;


ALTER FUNCTION "public"."promote_from_waitlist"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text" DEFAULT 'general'::"text", "p_data" json DEFAULT NULL::json, "p_related_id" "uuid" DEFAULT NULL::"uuid", "p_related_type" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    INSERT INTO public.notifications (
        user_id,
        title,
        body,
        type,
        data,
        related_id,
        related_type,
        is_read,
        created_at
    ) VALUES (
        p_user_id,
        p_title,
        p_body,
        p_type,
        p_data::jsonb,
        p_related_id,
        p_related_type,
        false,
        NOW()
    );
END;
$$;


ALTER FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" json, "p_related_id" "uuid", "p_related_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" "jsonb" DEFAULT '{}'::"jsonb", "p_reference_id" "uuid" DEFAULT NULL::"uuid", "p_reference_type" "text" DEFAULT NULL::"text", "p_scheduled_for" timestamp with time zone DEFAULT "now"()) RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO public.notification_queue (
        user_id, title, body, notification_type, data,
        reference_id, reference_type, scheduled_for
    ) VALUES (
        p_user_id, p_title, p_body, p_type, p_data,
        p_reference_id, p_reference_type, p_scheduled_for
    )
    RETURNING id INTO v_id;
    
    RETURN v_id;
END;
$$;


ALTER FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" "jsonb", "p_reference_id" "uuid", "p_reference_type" "text", "p_scheduled_for" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."register_for_event"("p_event_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing RECORD;
    v_application RECORD;
    v_entry_pass TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    SELECT * INTO v_existing FROM public.event_applications WHERE event_id = p_event_id AND user_id = v_user_id;
    IF v_existing IS NOT NULL THEN
        RETURN json_build_object('success', false, 'error', 'Already registered', 'application', row_to_json(v_existing));
    END IF;
    
    IF v_event.max_attendees IS NOT NULL THEN
        IF (SELECT COUNT(*) FROM public.event_applications WHERE event_id = p_event_id AND status = 'approved') >= v_event.max_attendees THEN
            RETURN json_build_object('success', false, 'error', 'Event is full');
        END IF;
    END IF;
    
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::text || p_event_id::text || NOW()::text) FROM 1 FOR 8));
    
    INSERT INTO public.event_applications (event_id, user_id, status, entry_pass, applied_at)
    VALUES (p_event_id, v_user_id, CASE WHEN v_event.is_public THEN 'approved' ELSE 'pending' END, v_entry_pass, NOW())
    RETURNING * INTO v_application;
    
    UPDATE public.events SET current_attendees = COALESCE(current_attendees, 0) + 1 WHERE id = p_event_id;
    
    -- Notification (with try-catch for constraint issues)
    BEGIN
        INSERT INTO public.notifications (user_id, title, message, type)
        VALUES (v_user_id, 'Registration Successful! 🎉', 'You are now registered for ' || v_event.title, 'event_registration');
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    
    RETURN json_build_object('success', true, 'application', row_to_json(v_application), 'entry_pass', v_entry_pass);
END;
$$;


ALTER FUNCTION "public"."register_for_event"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."register_for_event"("p_event_id" "uuid", "p_payment_id" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_event RECORD;
    v_existing RECORD;
    v_current_count INTEGER;
    v_entry_pass TEXT;
    v_status TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'NOT_AUTHENTICATED', 'message', 'Please login to register');
    END IF;
    
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'EVENT_NOT_FOUND', 'message', 'Event not found');
    END IF;
    
    -- Check if event ended
    IF v_event.end_date < NOW() THEN
        RETURN json_build_object('success', false, 'error', 'EVENT_ENDED', 'message', 'This event has already ended');
    END IF;
    
    -- Check registration window
    IF v_event.registration_end_date IS NOT NULL AND NOW() > v_event.registration_end_date THEN
        RETURN json_build_object('success', false, 'error', 'REGISTRATION_CLOSED', 'message', 'Registration has closed');
    END IF;
    
    -- Check if already registered
    SELECT * INTO v_existing FROM public.event_applications 
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    IF v_existing IS NOT NULL AND v_existing.status != 'cancelled' THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'ALREADY_REGISTERED', 
            'message', 'You are already registered for this event',
            'ticket', json_build_object(
                'id', v_existing.id,
                'status', v_existing.status,
                'entry_pass', v_existing.entry_pass_code
            )
        );
    END IF;
    
    -- Check capacity
    SELECT COUNT(*) INTO v_current_count 
    FROM public.event_applications 
    WHERE event_id = p_event_id AND status IN ('approved', 'pending');
    
    IF v_event.max_attendees IS NOT NULL AND v_current_count >= v_event.max_attendees THEN
        RETURN json_build_object('success', false, 'error', 'EVENT_FULL', 'message', 'Sorry, this event is full');
    END IF;
    
    -- Check payment for paid events
    IF (v_event.event_type = 'paid' OR v_event.is_paid = true) AND (p_payment_id IS NULL OR p_payment_id = '') THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'PAYMENT_REQUIRED', 
            'message', 'Payment required for this event',
            'price', v_event.price,
            'currency', v_event.currency
        );
    END IF;
    
    v_status := 'approved';
    v_entry_pass := 'NEX-' || UPPER(SUBSTRING(MD5(v_user_id::TEXT || p_event_id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    
    -- Insert or update
    IF v_existing IS NOT NULL THEN
        UPDATE public.event_applications
        SET status = v_status,
            entry_pass_code = v_entry_pass,
            entry_pass_generated_at = NOW(),
            payment_status = CASE WHEN v_event.is_paid THEN 'completed' ELSE 'not_required' END,
            payment_id = p_payment_id,
            payment_amount = v_event.price,
            updated_at = NOW()
        WHERE id = v_existing.id;
    ELSE
        INSERT INTO public.event_applications (
            event_id, user_id, status, entry_pass_code, entry_pass_generated_at,
            payment_status, payment_id, payment_amount
        ) VALUES (
            p_event_id, v_user_id, v_status, v_entry_pass, NOW(),
            CASE WHEN v_event.is_paid THEN 'completed' ELSE 'not_required' END,
            p_payment_id, v_event.price
        );
    END IF;
    
    -- Update attendee count
    UPDATE public.events 
    SET current_attendees = COALESCE(current_attendees, 0) + 1
    WHERE id = p_event_id;
    
    RETURN json_build_object(
        'success', true,
        'message', 'Registration successful!',
        'entry_pass', v_entry_pass
    );
END;
$$;


ALTER FUNCTION "public"."register_for_event"("p_event_id" "uuid", "p_payment_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."register_push_token"("p_token" "text", "p_device_type" "text" DEFAULT 'unknown'::"text", "p_device_name" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Upsert the token
    INSERT INTO public.push_tokens (user_id, token, device_type, device_name, updated_at, last_used_at)
    VALUES (v_user_id, p_token, p_device_type, p_device_name, NOW(), NOW())
    ON CONFLICT (user_id, token) 
    DO UPDATE SET 
        device_type = EXCLUDED.device_type,
        device_name = COALESCE(EXCLUDED.device_name, push_tokens.device_name),
        is_active = true,
        updated_at = NOW(),
        last_used_at = NOW();
    
    -- Create default notification preferences if not exists
    INSERT INTO public.notification_preferences (user_id)
    VALUES (v_user_id)
    ON CONFLICT (user_id) DO NOTHING;
    
    RETURN json_build_object('success', true, 'message', 'Token registered');
END;
$$;


ALTER FUNCTION "public"."register_push_token"("p_token" "text", "p_device_type" "text", "p_device_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."register_with_payment"("p_event_id" "uuid", "p_payment_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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


ALTER FUNCTION "public"."register_with_payment"("p_event_id" "uuid", "p_payment_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."remove_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    -- Check if requester is chairman
    IF NOT public.is_event_chairman(p_event_id, auth.uid()) THEN
        RETURN json_build_object('success', false, 'error', 'Only the chairman can remove staff');
    END IF;
    
    -- Cannot remove yourself if you're the event owner
    IF p_user_id = (SELECT organizer_id FROM public.events WHERE id = p_event_id) THEN
        RETURN json_build_object('success', false, 'error', 'Cannot remove the event owner');
    END IF;
    
    DELETE FROM public.event_staff
    WHERE event_id = p_event_id AND user_id = p_user_id;
    
    RETURN json_build_object('success', true, 'message', 'Staff member removed');
END;
$$;


ALTER FUNCTION "public"."remove_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."respond_staff_invite"("p_event_id" "uuid", "p_accept" boolean) RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_invite RECORD;
    v_event RECORD;
BEGIN
    v_user_id := auth.uid();
    
    -- Get invitation
    SELECT * INTO v_invite FROM public.event_staff
    WHERE event_id = p_event_id AND user_id = v_user_id AND status = 'pending';
    
    IF v_invite IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'No pending invitation found');
    END IF;
    
    -- Get event
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    -- Update status
    UPDATE public.event_staff
    SET 
        status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END,
        responded_at = NOW(),
        updated_at = NOW()
    WHERE event_id = p_event_id AND user_id = v_user_id;
    
    -- Notify chairman
    IF v_invite.invited_by IS NOT NULL THEN
        INSERT INTO public.notifications (
            user_id,
            type,
            title,
            message,
            data,
            is_read
        ) VALUES (
            v_invite.invited_by,
            'staff_response',
            'Staff Invitation ' || CASE WHEN p_accept THEN 'Accepted' ELSE 'Declined' END,
            (SELECT full_name FROM public.profiles WHERE id = v_user_id) || 
            CASE WHEN p_accept THEN ' accepted' ELSE ' declined' END || 
            ' your invitation to be ' || v_invite.role || ' for "' || v_event.title || '"',
            json_build_object(
                'event_id', p_event_id,
                'user_id', v_user_id,
                'accepted', p_accept
            )::jsonb,
            false
        );
        
        -- Queue push notification to chairman
        BEGIN
            PERFORM public.queue_notification(
                v_invite.invited_by,
                CASE WHEN p_accept THEN '✅ Invitation Accepted' ELSE '❌ Invitation Declined' END,
                (SELECT full_name FROM public.profiles WHERE id = v_user_id) ||
                CASE WHEN p_accept THEN ' is now ' || v_invite.role || ' for "' || v_event.title || '"' 
                     ELSE ' declined to join "' || v_event.title || '"' END,
                'staff_response',
                json_build_object('event_id', p_event_id, 'user_id', v_user_id, 'accepted', p_accept)::jsonb,
                p_event_id,
                'event'
            );
        EXCEPTION WHEN OTHERS THEN
            -- Silently ignore if queue_notification doesn't exist
            NULL;
        END;
    END IF;
    
    RETURN json_build_object(
        'success', true,
        'message', CASE WHEN p_accept 
            THEN 'You are now a ' || v_invite.role || ' for this event!' 
            ELSE 'Invitation declined' 
        END,
        'role', CASE WHEN p_accept THEN v_invite.role ELSE NULL END
    );
END;
$$;


ALTER FUNCTION "public"."respond_staff_invite"("p_event_id" "uuid", "p_accept" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_website"("p_user_id" "uuid", "p_prompt" "text", "p_html_content" "text", "p_title" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_website_id UUID;
BEGIN
    -- Insert the new website
    INSERT INTO public.generated_websites (
        user_id,
        prompt,
        html_content,
        title,
        status
    )
    VALUES (
        p_user_id,
        p_prompt,
        p_html_content,
        COALESCE(p_title, LEFT(p_prompt, 50) || '...'),
        'completed'
    )
    RETURNING id INTO v_website_id;
    
    -- Update the user's current website_html
    UPDATE public.profiles
    SET 
        website_html = p_html_content,
        vibe = p_prompt
    WHERE id = p_user_id;
    
    RETURN v_website_id;
END;
$$;


ALTER FUNCTION "public"."save_website"("p_user_id" "uuid", "p_prompt" "text", "p_html_content" "text", "p_title" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scan_event_qr"("p_event_id" "uuid", "p_entry_pass_code" "text", "p_scan_type" "text" DEFAULT 'entry'::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_application RECORD;
    v_attendee RECORD;
    v_result JSONB;
BEGIN
    -- Find the application by entry pass code
    SELECT 
        ea.id as app_id,
        ea.user_id,
        ea.status,
        ea.checked_in_at,
        ea.checked_out_at,
        p.full_name,
        p.avatar_url,
        p.job_title
    INTO v_application
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id
    AND ea.entry_pass_code = p_entry_pass_code;

    -- Check if pass found
    IF v_application IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Invalid Entry Pass',
            'error', 'This pass code is not valid for this event'
        );
    END IF;

    -- Check if approved
    IF v_application.status != 'approved' THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Not Approved',
            'error', 'This registration has not been approved yet'
        );
    END IF;

    -- Handle different scan types
    IF p_scan_type = 'entry' THEN
        -- Check if already checked in
        IF v_application.checked_in_at IS NOT NULL THEN
            RETURN jsonb_build_object(
                'success', false,
                'message', 'Already Checked In',
                'error', 'This attendee has already entered',
                'attendee', jsonb_build_object(
                    'id', v_application.user_id,
                    'name', v_application.full_name,
                    'avatar', v_application.avatar_url,
                    'title', v_application.job_title
                )
            );
        END IF;

        -- Mark as checked in
        UPDATE public.event_applications
        SET checked_in_at = NOW()
        WHERE id = v_application.app_id;

        RETURN jsonb_build_object(
            'success', true,
            'action', 'entry',
            'message', 'Entry Confirmed',
            'attendee', jsonb_build_object(
                'id', v_application.user_id,
                'name', v_application.full_name,
                'avatar', v_application.avatar_url,
                'title', v_application.job_title
            )
        );

    ELSIF p_scan_type = 'exit' THEN
        -- Check if checked in first
        IF v_application.checked_in_at IS NULL THEN
            RETURN jsonb_build_object(
                'success', false,
                'message', 'Not Checked In',
                'error', 'This attendee has not checked in yet'
            );
        END IF;

        -- Mark as checked out
        UPDATE public.event_applications
        SET checked_out_at = NOW()
        WHERE id = v_application.app_id;

        RETURN jsonb_build_object(
            'success', true,
            'action', 'exit',
            'message', 'Exit Recorded',
            'attendee', jsonb_build_object(
                'id', v_application.user_id,
                'name', v_application.full_name,
                'avatar', v_application.avatar_url,
                'title', v_application.job_title
            )
        );

    ELSIF p_scan_type = 'attendance' THEN
        -- Just mark attendance (update checked_in if not already)
        IF v_application.checked_in_at IS NULL THEN
            UPDATE public.event_applications
            SET checked_in_at = NOW()
            WHERE id = v_application.app_id;
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'action', 'attendance',
            'message', 'Attendance Marked',
            'attendee', jsonb_build_object(
                'id', v_application.user_id,
                'name', v_application.full_name,
                'avatar', v_application.avatar_url,
                'title', v_application.job_title
            )
        );
    ELSE
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Invalid Scan Type',
            'error', 'Unknown scan type: ' || p_scan_type
        );
    END IF;
END;
$$;


ALTER FUNCTION "public"."scan_event_qr"("p_event_id" "uuid", "p_entry_pass_code" "text", "p_scan_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scan_ticket_qr"("p_event_id" "uuid", "p_entry_pass" "text", "p_scan_type" "text" DEFAULT 'entry'::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_scanner_id UUID;
    v_app RECORD;
BEGIN
    v_scanner_id := auth.uid();
    
    IF NOT public.is_event_staff(p_event_id, v_scanner_id) THEN
        RETURN json_build_object('success', false, 'error', 'NOT_AUTHORIZED', 'message', 'Not authorized to scan');
    END IF;
    
    SELECT ea.*, p.full_name, p.avatar_url, p.job_title
    INTO v_app
    FROM public.event_applications ea
    JOIN public.profiles p ON p.id = ea.user_id
    WHERE ea.event_id = p_event_id AND ea.entry_pass_code = p_entry_pass;
    
    IF v_app IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'INVALID_TICKET', 'message', 'Invalid ticket');
    END IF;
    
    IF v_app.status != 'approved' THEN
        RETURN json_build_object(
            'success', false, 
            'error', 'TICKET_NOT_APPROVED', 
            'message', 'Ticket status: ' || v_app.status,
            'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url)
        );
    END IF;
    
    IF p_scan_type = 'entry' THEN
        IF v_app.entry_time IS NOT NULL THEN
            RETURN json_build_object(
                'success', false, 
                'error', 'ALREADY_CHECKED_IN',
                'message', 'Already checked in',
                'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url)
            );
        END IF;
        
        UPDATE public.event_applications SET entry_time = NOW() WHERE id = v_app.id;
        
        RETURN json_build_object(
            'success', true,
            'action', 'entry',
            'message', 'Entry confirmed!',
            'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url, 'title', v_app.job_title)
        );
    ELSE
        UPDATE public.event_applications SET exit_time = NOW() WHERE id = v_app.id;
        
        RETURN json_build_object(
            'success', true,
            'action', 'exit',
            'message', 'Exit confirmed!',
            'attendee', json_build_object('name', v_app.full_name, 'avatar', v_app.avatar_url)
        );
    END IF;
END;
$$;


ALTER FUNCTION "public"."scan_ticket_qr"("p_event_id" "uuid", "p_entry_pass" "text", "p_scan_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."send_connection_request"("target_user_id" "uuid", "request_method" "text" DEFAULT 'search'::"text", "request_message" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_current_user UUID := auth.uid();
    v_existing_connection RECORD;
    v_existing_request RECORD;
BEGIN
    -- Validate
    IF v_current_user IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    IF v_current_user = target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot connect with yourself');
    END IF;

    -- Check if already connected
    SELECT id INTO v_existing_connection
    FROM public.connections
    WHERE ((user_id = v_current_user AND connected_user_id = target_user_id)
       OR (user_id = target_user_id AND connected_user_id = v_current_user))
    AND status = 'accepted'
    LIMIT 1;

    IF v_existing_connection IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already connected');
    END IF;

    -- Check for existing pending request
    SELECT id, sender_id INTO v_existing_request
    FROM public.connection_requests
    WHERE ((sender_id = v_current_user AND receiver_id = target_user_id)
       OR (sender_id = target_user_id AND receiver_id = v_current_user))
    AND status = 'pending'
    LIMIT 1;

    IF v_existing_request IS NOT NULL THEN
        IF v_existing_request.sender_id = v_current_user THEN
            RETURN jsonb_build_object('success', false, 'error', 'Request already sent');
        ELSE
            -- They sent us a request, auto-accept it
            PERFORM public.accept_connection_request(target_user_id);
            RETURN jsonb_build_object('success', true, 'auto_accepted', true, 'message', 'Request accepted automatically');
        END IF;
    END IF;

    -- Create new request (NOW SAFE without the constraint)
    INSERT INTO public.connection_requests (sender_id, receiver_id, request_via, message)
    VALUES (v_current_user, target_user_id, request_method, request_message);

    -- Notify the target user
    INSERT INTO public.notifications (user_id, title, message, type, related_user_id)
    VALUES (
        target_user_id,
        'New Connection Request 🔔',
        'Someone wants to connect with you!',
        'connection_request',
        v_current_user
    );

    RETURN jsonb_build_object('success', true, 'message', 'Request sent');
END;
$$;


ALTER FUNCTION "public"."send_connection_request"("target_user_id" "uuid", "request_method" "text", "request_message" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trigger_set_nex_id"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- Only assign if NULL
    IF NEW.nex_id IS NULL THEN
        NEW.nex_id := generate_custom_nex_id();
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trigger_set_nex_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."unregister_push_token"("p_token" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    UPDATE public.push_tokens 
    SET is_active = false, updated_at = NOW()
    WHERE user_id = auth.uid() AND token = p_token;
    
    RETURN json_build_object('success', true, 'message', 'Token unregistered');
END;
$$;


ALTER FUNCTION "public"."unregister_push_token"("p_token" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_event_status"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    -- Move published events that have ended to 'completed'
    UPDATE public.events
    SET status = 'completed',
        actual_end_time = COALESCE(actual_end_time, end_date)
    WHERE status = 'published'
    AND end_date < NOW();
    
    -- Update events that are currently happening
    UPDATE public.events
    SET actual_start_time = COALESCE(actual_start_time, start_date)
    WHERE status = 'published'
    AND start_date <= NOW()
    AND end_date >= NOW()
    AND actual_start_time IS NULL;
END;
$$;


ALTER FUNCTION "public"."update_event_status"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_notification_preferences"("p_preferences" "jsonb") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    INSERT INTO public.notification_preferences (user_id)
    VALUES (auth.uid())
    ON CONFLICT (user_id) DO UPDATE SET
        event_updates = COALESCE((p_preferences->>'event_updates')::boolean, notification_preferences.event_updates),
        event_reminders = COALESCE((p_preferences->>'event_reminders')::boolean, notification_preferences.event_reminders),
        event_cancellations = COALESCE((p_preferences->>'event_cancellations')::boolean, notification_preferences.event_cancellations),
        registration_updates = COALESCE((p_preferences->>'registration_updates')::boolean, notification_preferences.registration_updates),
        connection_requests = COALESCE((p_preferences->>'connection_requests')::boolean, notification_preferences.connection_requests),
        connection_accepted = COALESCE((p_preferences->>'connection_accepted')::boolean, notification_preferences.connection_accepted),
        chat_messages = COALESCE((p_preferences->>'chat_messages')::boolean, notification_preferences.chat_messages),
        reminder_hours_before = COALESCE((p_preferences->>'reminder_hours_before')::integer, notification_preferences.reminder_hours_before),
        quiet_hours_enabled = COALESCE((p_preferences->>'quiet_hours_enabled')::boolean, notification_preferences.quiet_hours_enabled),
        updated_at = NOW();
    
    RETURN json_build_object('success', true, 'message', 'Preferences updated');
END;
$$;


ALTER FUNCTION "public"."update_notification_preferences"("p_preferences" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_relationship_strength"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- Increase strength based on interaction type
    UPDATE public.connections
    SET 
        relationship_strength = LEAST(100, relationship_strength + 
            CASE NEW.interaction_type
                WHEN 'message_sent' THEN 2
                WHEN 'event_together' THEN 10
                WHEN 'card_shared' THEN 5
                WHEN 'profile_view' THEN 1
                ELSE 1
            END
        ),
        last_interaction_at = NOW(),
        interaction_count = interaction_count + 1
    WHERE 
        (user_id = NEW.user_id AND connected_user_id = NEW.target_user_id)
        OR (user_id = NEW.target_user_id AND connected_user_id = NEW.user_id);
    
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_relationship_strength"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_theme_preferences"("p_user_id" "uuid", "p_theme" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_result JSONB;
BEGIN
    -- Update theme with deep merge
    UPDATE profiles
    SET 
        theme_preferences = COALESCE(theme_preferences, '{}'::jsonb) || p_theme,
        settings_updated_at = NOW()
    WHERE id = p_user_id
    RETURNING theme_preferences INTO v_result;
    
    RETURN jsonb_build_object(
        'success', true,
        'theme', v_result
    );
END;
$$;


ALTER FUNCTION "public"."update_theme_preferences"("p_user_id" "uuid", "p_theme" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_user_settings"("p_user_id" "uuid", "p_settings" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_result JSONB;
BEGIN
    -- Update settings with deep merge
    UPDATE profiles
    SET 
        app_settings = COALESCE(app_settings, '{}'::jsonb) || p_settings,
        settings_updated_at = NOW()
    WHERE id = p_user_id
    RETURNING app_settings INTO v_result;
    
    RETURN jsonb_build_object(
        'success', true,
        'settings', v_result
    );
END;
$$;


ALTER FUNCTION "public"."update_user_settings"("p_user_id" "uuid", "p_settings" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."use_credits"("p_user_id" "uuid", "p_amount" integer, "p_description" "text" DEFAULT 'Website generation'::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_current_credits INTEGER;
    v_new_balance INTEGER;
BEGIN
    -- Get current credits with row lock
    SELECT credits INTO v_current_credits
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;
    
    -- Check if user exists
    IF v_current_credits IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found'
        );
    END IF;
    
    -- Check if user has enough credits
    IF v_current_credits < p_amount THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Insufficient credits',
            'current_balance', v_current_credits
        );
    END IF;
    
    -- Calculate new balance
    v_new_balance := v_current_credits - p_amount;
    
    -- Update user's credits
    UPDATE public.profiles
    SET 
        credits = v_new_balance,
        lifetime_credits_used = lifetime_credits_used + p_amount
    WHERE id = p_user_id;
    
    -- Log the transaction
    INSERT INTO public.credit_transactions (
        user_id,
        amount,
        balance_after,
        type,
        description
    )
    VALUES (
        p_user_id,
        -p_amount,
        v_new_balance,
        'usage',
        p_description
    );
    
    -- Return success
    RETURN jsonb_build_object(
        'success', true,
        'new_balance', v_new_balance,
        'credits_used', p_amount
    );
END;
$$;


ALTER FUNCTION "public"."use_credits"("p_user_id" "uuid", "p_amount" integer, "p_description" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_entry_pass"("p_entry_pass_code" "text", "p_event_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_scanner_id UUID;
    v_application RECORD;
    v_attendee RECORD;
    v_event RECORD;
BEGIN
    v_scanner_id := auth.uid();
    
    IF v_scanner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check if scanner is the event organizer
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
    
    IF v_event IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Event not found');
    END IF;
    
    IF v_event.organizer_id != v_scanner_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only event organizer can scan entry passes');
    END IF;
    
    -- Find the application
    SELECT * INTO v_application 
    FROM public.event_applications 
    WHERE entry_pass_code = p_entry_pass_code AND event_id = p_event_id;
    
    IF v_application IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid entry pass');
    END IF;
    
    IF v_application.status != 'approved' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Application not approved');
    END IF;
    
    IF v_application.checked_in_at IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Already checked in', 'checked_in_at', v_application.checked_in_at);
    END IF;
    
    -- Get attendee info
    SELECT full_name, avatar_url, job_title, company_name INTO v_attendee
    FROM public.profiles WHERE id = v_application.user_id;
    
    -- Mark as checked in
    UPDATE public.event_applications
    SET 
        status = 'checked_in',
        checked_in_at = NOW(),
        checked_in_by = v_scanner_id
    WHERE id = v_application.id;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Check-in successful!',
        'attendee', jsonb_build_object(
            'id', v_application.user_id,
            'name', v_attendee.full_name,
            'avatar', v_attendee.avatar_url,
            'title', v_attendee.job_title,
            'company', v_attendee.company_name
        )
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."verify_entry_pass"("p_entry_pass_code" "text", "p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_payment"("p_order_id" "uuid", "p_razorpay_payment_id" "text" DEFAULT NULL::"text", "p_razorpay_signature" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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


ALTER FUNCTION "public"."verify_payment"("p_order_id" "uuid", "p_razorpay_payment_id" "text", "p_razorpay_signature" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."api_keys" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "key_hash" "text" NOT NULL,
    "key_prefix" "text" NOT NULL,
    "scopes" "text"[] DEFAULT '{read}'::"text"[],
    "is_active" boolean DEFAULT true,
    "last_used_at" timestamp with time zone,
    "use_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."api_keys" OWNER TO "postgres";


COMMENT ON TABLE "public"."api_keys" IS 'User API keys for external integrations';



CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid",
    "action" "text" NOT NULL,
    "resource_type" "text",
    "resource_id" "uuid",
    "old_values" "jsonb",
    "new_values" "jsonb",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "ip_address" "inet",
    "user_agent" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."audit_logs" OWNER TO "postgres";


COMMENT ON TABLE "public"."audit_logs" IS 'Security and action audit trail';



CREATE TABLE IF NOT EXISTS "public"."business_cards" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "template_id" "text" DEFAULT 'classic'::"text",
    "primary_color" "text" DEFAULT '#6366f1'::"text",
    "secondary_color" "text" DEFAULT '#a855f7'::"text",
    "text_color" "text" DEFAULT '#FFFFFF'::"text",
    "background_color" "text" DEFAULT '#121212'::"text",
    "show_photo" boolean DEFAULT true,
    "show_company_logo" boolean DEFAULT false,
    "company_logo_url" "text",
    "show_qr_code" boolean DEFAULT true,
    "show_social_links" boolean DEFAULT true,
    "display_fields" "jsonb" DEFAULT '["name", "headline", "company", "email", "phone", "linkedin"]'::"jsonb",
    "qr_code_data" "text",
    "nfc_tag_id" "text",
    "scan_count" integer DEFAULT 0,
    "share_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."business_cards" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."chat_conversations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "website_id" "uuid",
    "title" "text" DEFAULT 'New Conversation'::"text",
    "summary" "text",
    "is_active" boolean DEFAULT true,
    "is_archived" boolean DEFAULT false,
    "message_count" integer DEFAULT 0,
    "last_message_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."chat_conversations" OWNER TO "postgres";


COMMENT ON TABLE "public"."chat_conversations" IS 'AI chat sessions for website refinement';



CREATE TABLE IF NOT EXISTS "public"."chat_messages" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "content" "text" NOT NULL,
    "html_changes" "text",
    "css_changes" "text",
    "tokens_used" integer DEFAULT 0,
    "model_used" "text",
    "is_edited" boolean DEFAULT false,
    "edited_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chat_messages_role_check" CHECK (("role" = ANY (ARRAY['user'::"text", 'assistant'::"text", 'system'::"text"])))
);


ALTER TABLE "public"."chat_messages" OWNER TO "postgres";


COMMENT ON TABLE "public"."chat_messages" IS 'Individual messages in AI chat conversations';



CREATE TABLE IF NOT EXISTS "public"."chats" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user1_id" "uuid" NOT NULL,
    "user2_id" "uuid" NOT NULL,
    "last_message_id" "uuid",
    "last_message_text" "text",
    "last_message_at" timestamp with time zone,
    "last_message_sender_id" "uuid",
    "user1_unread_count" integer DEFAULT 0,
    "user2_unread_count" integer DEFAULT 0,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "no_self_chat" CHECK (("user1_id" <> "user2_id"))
);


ALTER TABLE "public"."chats" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."connection_requests" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "sender_id" "uuid" NOT NULL,
    "receiver_id" "uuid" NOT NULL,
    "message" "text",
    "request_via" "text" DEFAULT 'search'::"text",
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "responded_at" timestamp with time zone,
    CONSTRAINT "connection_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'rejected'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."connection_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."connection_tags" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "connection_id" "uuid" NOT NULL,
    "tag_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."connection_tags" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."connections" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "connected_user_id" "uuid" NOT NULL,
    "connected_via" "text" DEFAULT 'qr'::"text",
    "connected_at_event" "uuid",
    "connected_at_location" "text",
    "relationship_strength" integer DEFAULT 50,
    "notes" "text",
    "is_favorite" boolean DEFAULT false,
    "is_archived" boolean DEFAULT false,
    "last_interaction_at" timestamp with time zone DEFAULT "now"(),
    "interaction_count" integer DEFAULT 1,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "status" "text" DEFAULT 'accepted'::"text",
    "responded_at" timestamp with time zone,
    CONSTRAINT "connections_connected_via_check" CHECK (("connected_via" = ANY (ARRAY['qr'::"text", 'nfc'::"text", 'search'::"text", 'event'::"text", 'invite'::"text", 'mutual'::"text"]))),
    CONSTRAINT "connections_relationship_strength_check" CHECK ((("relationship_strength" >= 0) AND ("relationship_strength" <= 100))),
    CONSTRAINT "connections_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'blocked'::"text"]))),
    CONSTRAINT "no_self_connection" CHECK (("user_id" <> "connected_user_id"))
);


ALTER TABLE "public"."connections" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."credit_transactions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "amount" integer NOT NULL,
    "balance_after" integer NOT NULL,
    "type" "text" NOT NULL,
    "description" "text",
    "reference_id" "text",
    "reference_type" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "credit_transactions_type_check" CHECK (("type" = ANY (ARRAY['purchase'::"text", 'usage'::"text", 'bonus'::"text", 'refund'::"text", 'subscription'::"text", 'referral'::"text"])))
);


ALTER TABLE "public"."credit_transactions" OWNER TO "postgres";


COMMENT ON TABLE "public"."credit_transactions" IS 'Credit purchase and usage history';



CREATE TABLE IF NOT EXISTS "public"."event_applications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "message" "text",
    "answers" "jsonb" DEFAULT '{}'::"jsonb",
    "entry_pass_code" "text",
    "entry_pass_generated_at" timestamp with time zone,
    "checked_in_at" timestamp with time zone,
    "checked_in_by" "uuid",
    "applied_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "attendance_marked_at" timestamp with time zone,
    "attendance_marked_by" "uuid",
    "entry_time" timestamp with time zone,
    "exit_time" timestamp with time zone,
    "payment_status" "text" DEFAULT 'not_required'::"text",
    "payment_amount" numeric(10,2),
    "payment_id" "text",
    "payment_date" timestamp with time zone,
    "cancellation_reason" "text",
    "cancelled_at" timestamp with time zone,
    "cancelled_by" "uuid",
    "waitlist_position" integer,
    "promoted_from_waitlist_at" timestamp with time zone,
    "checked_out_at" timestamp with time zone,
    CONSTRAINT "event_applications_payment_status_check" CHECK (("payment_status" = ANY (ARRAY['not_required'::"text", 'pending'::"text", 'completed'::"text", 'refunded'::"text", 'failed'::"text"]))),
    CONSTRAINT "event_applications_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text", 'waitlisted'::"text", 'checked_in'::"text"])))
);


ALTER TABLE "public"."event_applications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_editions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "parent_event_id" "uuid",
    "edition_name" "text" NOT NULL,
    "edition_year" integer,
    "edition_number" integer,
    "attendee_count" integer,
    "highlights_summary" "text",
    "cover_image_url" "text",
    "gallery_count" integer DEFAULT 0,
    "video_count" integer DEFAULT 0,
    "event_date" "date",
    "venue" "text",
    "city" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."event_editions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_highlights" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "media_id" "uuid",
    "timestamp_seconds" integer,
    "highlight_type" "text" DEFAULT 'moment'::"text",
    "display_order" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "event_highlights_highlight_type_check" CHECK (("highlight_type" = ANY (ARRAY['moment'::"text", 'speaker'::"text", 'activity'::"text", 'achievement'::"text", 'testimonial'::"text"])))
);


ALTER TABLE "public"."event_highlights" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_media" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "media_url" "text" NOT NULL,
    "thumbnail_url" "text",
    "media_type" "text" NOT NULL,
    "title" "text",
    "description" "text",
    "duration_seconds" integer,
    "file_size_bytes" bigint,
    "mime_type" "text",
    "width" integer,
    "height" integer,
    "display_order" integer DEFAULT 0,
    "is_featured" boolean DEFAULT false,
    "is_visible" boolean DEFAULT true,
    "view_count" integer DEFAULT 0,
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "event_media_media_type_check" CHECK (("media_type" = ANY (ARRAY['poster'::"text", 'cover'::"text", 'gallery'::"text", 'video'::"text", 'previous_photo'::"text", 'previous_video'::"text", 'highlight'::"text", 'teaser'::"text"])))
);


ALTER TABLE "public"."event_media" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_photos" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "photo_url" "text" NOT NULL,
    "caption" "text",
    "photo_type" "text" DEFAULT 'gallery'::"text",
    "uploaded_by" "uuid",
    "display_order" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "event_photos_photo_type_check" CHECK (("photo_type" = ANY (ARRAY['poster'::"text", 'cover'::"text", 'gallery'::"text", 'previous'::"text"])))
);


ALTER TABLE "public"."event_photos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_registrations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'registered'::"text",
    "checked_in_at" timestamp with time zone,
    "registered_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "event_registrations_status_check" CHECK (("status" = ANY (ARRAY['registered'::"text", 'checked_in'::"text", 'cancelled'::"text", 'no_show'::"text"])))
);


ALTER TABLE "public"."event_registrations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_roles" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'participant'::"text" NOT NULL,
    "assigned_by" "uuid",
    "assigned_at" timestamp with time zone DEFAULT "now"(),
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "permissions" "jsonb" DEFAULT '{}'::"jsonb",
    "can_approve_registrations" boolean DEFAULT false,
    "can_check_in_attendees" boolean DEFAULT false,
    "can_manage_staff" boolean DEFAULT false,
    "can_edit_event" boolean DEFAULT false,
    CONSTRAINT "event_roles_role_check" CHECK (("role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text", 'volunteer'::"text", 'participant'::"text"])))
);


ALTER TABLE "public"."event_roles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_staff" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "invited_by" "uuid",
    "invited_at" timestamp with time zone DEFAULT "now"(),
    "responded_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "event_staff_role_check" CHECK (("role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text", 'volunteer'::"text"]))),
    CONSTRAINT "event_staff_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'declined'::"text"])))
);


ALTER TABLE "public"."event_staff" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."events" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "organizer_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "cover_image_url" "text",
    "event_type" "text" DEFAULT 'in_person'::"text",
    "category" "text",
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "start_date" timestamp with time zone NOT NULL,
    "end_date" timestamp with time zone,
    "timezone" "text" DEFAULT 'UTC'::"text",
    "venue_name" "text",
    "address" "text",
    "city" "text",
    "country" "text",
    "location_coordinates" "point",
    "virtual_link" "text",
    "virtual_platform" "text",
    "max_attendees" integer,
    "current_attendees" integer DEFAULT 0,
    "is_registration_required" boolean DEFAULT true,
    "registration_deadline" timestamp with time zone,
    "is_public" boolean DEFAULT true,
    "is_invite_only" boolean DEFAULT false,
    "is_verified" boolean DEFAULT false,
    "organizer_kyc_verified" boolean DEFAULT false,
    "status" "text" DEFAULT 'draft'::"text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "exit_pass_required" boolean DEFAULT false,
    "registration_start_date" timestamp with time zone,
    "registration_end_date" timestamp with time zone,
    "is_paid" boolean DEFAULT false,
    "ticket_price" numeric(10,2) DEFAULT 0,
    "currency" "text" DEFAULT 'INR'::"text",
    "auto_approve" boolean DEFAULT true,
    "requires_approval" boolean DEFAULT false,
    "enable_waitlist" boolean DEFAULT true,
    "waitlist_limit" integer,
    "checked_in_count" integer DEFAULT 0,
    "actual_start_time" timestamp with time zone,
    "actual_end_time" timestamp with time zone,
    "allow_guest_registration" boolean DEFAULT false,
    "requires_rsvp" boolean DEFAULT false,
    "cancellation_policy" "text",
    "refund_policy" "text",
    "price" numeric(10,2) DEFAULT 0,
    "event_status" "text" DEFAULT 'upcoming'::"text",
    "cancelled_at" timestamp with time zone,
    CONSTRAINT "events_event_type_check" CHECK (("event_type" = ANY (ARRAY['in_person'::"text", 'virtual'::"text", 'hybrid'::"text"]))),
    CONSTRAINT "events_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'published'::"text", 'cancelled'::"text", 'completed'::"text"])))
);


ALTER TABLE "public"."events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."feedback" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid",
    "type" "text" NOT NULL,
    "subject" "text" NOT NULL,
    "message" "text" NOT NULL,
    "screenshot_urls" "text"[] DEFAULT '{}'::"text"[],
    "status" "text" DEFAULT 'open'::"text",
    "priority" "text" DEFAULT 'medium'::"text",
    "admin_response" "text",
    "responded_at" timestamp with time zone,
    "responded_by" "uuid",
    "app_version" "text",
    "device_info" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "feedback_priority_check" CHECK (("priority" = ANY (ARRAY['low'::"text", 'medium'::"text", 'high'::"text", 'critical'::"text"]))),
    CONSTRAINT "feedback_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'in_progress'::"text", 'resolved'::"text", 'closed'::"text"]))),
    CONSTRAINT "feedback_type_check" CHECK (("type" = ANY (ARRAY['bug'::"text", 'feature'::"text", 'general'::"text", 'support'::"text"])))
);


ALTER TABLE "public"."feedback" OWNER TO "postgres";


COMMENT ON TABLE "public"."feedback" IS 'User feedback and bug reports';



CREATE TABLE IF NOT EXISTS "public"."generated_websites" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text",
    "prompt" "text" NOT NULL,
    "html_content" "text" NOT NULL,
    "css_content" "text",
    "js_content" "text",
    "thumbnail_url" "text",
    "preview_url" "text",
    "status" "text" DEFAULT 'completed'::"text",
    "is_published" boolean DEFAULT false,
    "published_url" "text",
    "published_at" timestamp with time zone,
    "custom_domain" "text",
    "view_count" integer DEFAULT 0,
    "model_used" "text" DEFAULT 'gpt-4'::"text",
    "tokens_used" integer DEFAULT 0,
    "generation_time_ms" integer,
    "version" integer DEFAULT 1,
    "parent_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "generated_websites_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'generating'::"text", 'completed'::"text", 'published'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."generated_websites" OWNER TO "postgres";


COMMENT ON TABLE "public"."generated_websites" IS 'History of all AI-generated websites';



CREATE TABLE IF NOT EXISTS "public"."messages" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "chat_id" "uuid" NOT NULL,
    "sender_id" "uuid" NOT NULL,
    "content" "text" NOT NULL,
    "message_type" "text" DEFAULT 'text'::"text",
    "attachment_url" "text",
    "attachment_name" "text",
    "attachment_size" integer,
    "shared_card_id" "uuid",
    "shared_event_id" "uuid",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "is_edited" boolean DEFAULT false,
    "edited_at" timestamp with time zone,
    "is_deleted" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "media_url" "text",
    "file_name" "text",
    CONSTRAINT "messages_message_type_check" CHECK (("message_type" = ANY (ARRAY['text'::"text", 'image'::"text", 'file'::"text", 'card'::"text", 'event'::"text", 'location'::"text"])))
);


ALTER TABLE "public"."messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."network_interactions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "target_user_id" "uuid" NOT NULL,
    "interaction_type" "text" NOT NULL,
    "event_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "network_interactions_interaction_type_check" CHECK (("interaction_type" = ANY (ARRAY['profile_view'::"text", 'message_sent'::"text", 'event_together'::"text", 'card_shared'::"text", 'card_scanned'::"text", 'connection_made'::"text"])))
);


ALTER TABLE "public"."network_interactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."nex_id_seq"
    START WITH 10001
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."nex_id_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nex_id_tracker" (
    "lock_id" boolean DEFAULT true NOT NULL,
    "current_year" integer NOT NULL,
    "current_seq" integer NOT NULL,
    "current_suffix" character(1) NOT NULL,
    CONSTRAINT "single_row_check" CHECK ("lock_id")
);


ALTER TABLE "public"."nex_id_tracker" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_log" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "push_token_id" "uuid",
    "title" "text" NOT NULL,
    "body" "text" NOT NULL,
    "data" "jsonb" DEFAULT '{}'::"jsonb",
    "notification_type" "text",
    "expo_ticket_id" "text",
    "expo_status" "text",
    "sent_at" timestamp with time zone DEFAULT "now"(),
    "opened_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notification_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_preferences" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "event_updates" boolean DEFAULT true,
    "event_reminders" boolean DEFAULT true,
    "event_cancellations" boolean DEFAULT true,
    "registration_updates" boolean DEFAULT true,
    "connection_requests" boolean DEFAULT true,
    "connection_accepted" boolean DEFAULT true,
    "chat_messages" boolean DEFAULT true,
    "reminder_hours_before" integer DEFAULT 24,
    "quiet_hours_enabled" boolean DEFAULT false,
    "quiet_hours_start" time without time zone DEFAULT '22:00:00'::time without time zone,
    "quiet_hours_end" time without time zone DEFAULT '08:00:00'::time without time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notification_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_queue" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "body" "text" NOT NULL,
    "data" "jsonb" DEFAULT '{}'::"jsonb",
    "notification_type" "text" NOT NULL,
    "reference_id" "uuid",
    "reference_type" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "scheduled_for" timestamp with time zone DEFAULT "now"(),
    "sent_at" timestamp with time zone,
    "error_message" "text",
    "retry_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notification_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "message" "text" NOT NULL,
    "type" "text" DEFAULT 'general'::"text",
    "related_user_id" "uuid",
    "related_event_id" "uuid",
    "related_chat_id" "uuid",
    "action_url" "text",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "body" "text",
    "data" "jsonb" DEFAULT '{}'::"jsonb",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    CONSTRAINT "notifications_type_check" CHECK (("type" = ANY (ARRAY['general'::"text", 'connection_request'::"text", 'connection_accepted'::"text", 'message'::"text", 'event_invite'::"text", 'event_reminder'::"text", 'event_registration'::"text", 'event_cancellations'::"text", 'system'::"text", 'staff_invitation'::"text", 'staff_response'::"text", 'tour_welcome'::"text"])))
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_orders" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "order_type" "text" NOT NULL,
    "reference_id" "uuid",
    "amount" numeric(10,2) NOT NULL,
    "currency" "text" DEFAULT 'INR'::"text",
    "razorpay_order_id" "text",
    "razorpay_payment_id" "text",
    "razorpay_signature" "text",
    "status" "text" DEFAULT 'created'::"text",
    "payment_method" "text",
    "description" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "paid_at" timestamp with time zone,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '00:30:00'::interval),
    "error_code" "text",
    "error_description" "text"
);


ALTER TABLE "public"."payment_orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_refunds" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "reason" "text",
    "razorpay_refund_id" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "initiated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "processed_at" timestamp with time zone
);


ALTER TABLE "public"."payment_refunds" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_transactions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "transaction_type" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "currency" "text" DEFAULT 'INR'::"text",
    "razorpay_payment_id" "text",
    "razorpay_refund_id" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "payment_method" "text",
    "bank" "text",
    "wallet" "text",
    "vpa" "text",
    "card_last4" "text",
    "card_network" "text",
    "raw_response" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "event_id" "uuid",
    "amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'USD'::"text",
    "status" "text" DEFAULT 'pending'::"text",
    "provider" "text" DEFAULT 'mock'::"text",
    "provider_order_id" "text",
    "provider_payment_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."portfolio_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "content_type" "text" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "image_url" "text",
    "link_url" "text",
    "link_title" "text",
    "additional_images" "text"[],
    "tags" "text"[],
    "views_count" integer DEFAULT 0,
    "is_featured" boolean DEFAULT false,
    "is_visible" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "portfolio_items_content_type_check" CHECK (("content_type" = ANY (ARRAY['image'::"text", 'link'::"text", 'project'::"text", 'post'::"text"])))
);


ALTER TABLE "public"."portfolio_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "email" "text",
    "phone" "text",
    "full_name" "text" DEFAULT ''::"text" NOT NULL,
    "username" "text",
    "avatar_url" "text",
    "cover_photo_url" "text",
    "city" "text",
    "state" "text",
    "country" "text",
    "location_coordinates" "point",
    "professional_category" "text",
    "headline" "text",
    "bio" "text",
    "job_title" "text",
    "company_name" "text",
    "industry" "text",
    "years_of_experience" integer DEFAULT 0,
    "linkedin_url" "text",
    "twitter_url" "text",
    "github_url" "text",
    "website_url" "text",
    "portfolio_url" "text",
    "skills" "text"[] DEFAULT '{}'::"text"[],
    "interests" "text"[] DEFAULT '{}'::"text"[],
    "looking_for" "text"[] DEFAULT '{}'::"text"[],
    "resume_url" "text",
    "experience" "jsonb" DEFAULT '[]'::"jsonb",
    "education" "jsonb" DEFAULT '[]'::"jsonb",
    "projects" "jsonb" DEFAULT '[]'::"jsonb",
    "is_verified" boolean DEFAULT false,
    "is_premium" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "is_profile_complete" boolean DEFAULT false,
    "profile_completion_percentage" integer DEFAULT 0,
    "is_public" boolean DEFAULT true,
    "show_email" boolean DEFAULT false,
    "show_phone" boolean DEFAULT false,
    "allow_messages_from" "text" DEFAULT 'connections'::"text",
    "connection_count" integer DEFAULT 0,
    "event_count" integer DEFAULT 0,
    "auth_provider" "text" DEFAULT 'email'::"text",
    "last_active_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "resume_visible" boolean DEFAULT true,
    "is_event_organizer" boolean DEFAULT false,
    "is_event_host" boolean DEFAULT false,
    "host_verified_at" timestamp with time zone,
    "nex_id" "text",
    "theme_preferences" "jsonb" DEFAULT '{"cardStyle": "modern", "cardTheme": "midnight", "fontStyle": "modern", "accentColor": "#6366f1"}'::"jsonb",
    "app_settings" "jsonb" DEFAULT '{"privacy": {"showLastActive": true, "showOnlineStatus": true, "profileVisibility": "public"}, "preferences": {"darkMode": true, "soundEffects": true, "hapticFeedback": true}, "notifications": {"push": true, "email": true, "events": true, "messages": true, "connections": true}}'::"jsonb",
    "settings_updated_at" timestamp with time zone DEFAULT "now"(),
    "card_theme" "text" DEFAULT 'midnight'::"text",
    "card_font" "text" DEFAULT 'modern'::"text",
    "banner_url" "text",
    CONSTRAINT "profiles_allow_messages_from_check" CHECK (("allow_messages_from" = ANY (ARRAY['everyone'::"text", 'connections'::"text", 'none'::"text"]))),
    CONSTRAINT "profiles_professional_category_check" CHECK (("professional_category" = ANY (ARRAY['student'::"text", 'founder'::"text", 'employee'::"text", 'entrepreneur'::"text", 'investor'::"text", 'mentor'::"text", 'freelancer'::"text", 'corporate'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON COLUMN "public"."profiles"."resume_visible" IS 'Whether the resume is visible to other users';



CREATE TABLE IF NOT EXISTS "public"."push_tokens" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "token" "text" NOT NULL,
    "device_type" "text" DEFAULT 'unknown'::"text",
    "device_name" "text",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "last_used_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."push_tokens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."site_configs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "username" "text" NOT NULL,
    "design_manifest" "jsonb",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"())
);


ALTER TABLE "public"."site_configs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tags" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "color" "text" DEFAULT '#6366f1'::"text",
    "icon" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."tags" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "category" "text" NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "html_content" "text" NOT NULL,
    "css_content" "text",
    "thumbnail_url" "text",
    "preview_url" "text",
    "is_premium" boolean DEFAULT false,
    "is_featured" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "use_count" integer DEFAULT 0,
    "rating" numeric(3,2) DEFAULT 0.00,
    "rating_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."templates" OWNER TO "postgres";


COMMENT ON TABLE "public"."templates" IS 'Pre-built website templates';



CREATE TABLE IF NOT EXISTS "public"."user_favorites" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "template_id" "uuid",
    "website_id" "uuid",
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "favorites_must_have_item" CHECK (((("template_id" IS NOT NULL) AND ("website_id" IS NULL)) OR (("template_id" IS NULL) AND ("website_id" IS NOT NULL))))
);


ALTER TABLE "public"."user_favorites" OWNER TO "postgres";


COMMENT ON TABLE "public"."user_favorites" IS 'User bookmarked templates and websites';



CREATE TABLE IF NOT EXISTS "public"."user_portfolio" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "content_type" "text" NOT NULL,
    "image_url" "text",
    "thumbnail_url" "text",
    "link_url" "text",
    "link_title" "text",
    "link_description" "text",
    "link_preview_image" "text",
    "title" "text",
    "description" "text",
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "display_order" integer DEFAULT 0,
    "is_featured" boolean DEFAULT false,
    "view_count" integer DEFAULT 0,
    "like_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "additional_images" "text"[] DEFAULT '{}'::"text"[],
    CONSTRAINT "user_portfolio_content_type_check" CHECK (("content_type" = ANY (ARRAY['image'::"text", 'link'::"text", 'project'::"text"])))
);


ALTER TABLE "public"."user_portfolio" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "session_token" "text",
    "refresh_token" "text",
    "device_type" "text",
    "device_name" "text",
    "device_info" "jsonb" DEFAULT '{}'::"jsonb",
    "ip_address" "inet",
    "user_agent" "text",
    "location_country" "text",
    "location_city" "text",
    "is_active" boolean DEFAULT true,
    "last_active_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."user_sessions" OWNER TO "postgres";


COMMENT ON TABLE "public"."user_sessions" IS 'Active user sessions tracking';



CREATE TABLE IF NOT EXISTS "public"."user_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "theme" "text" DEFAULT 'dark'::"text",
    "push_notifications" boolean DEFAULT true,
    "email_notifications" boolean DEFAULT true,
    "message_notifications" boolean DEFAULT true,
    "event_notifications" boolean DEFAULT true,
    "connection_notifications" boolean DEFAULT true,
    "profile_visibility" "text" DEFAULT 'public'::"text",
    "show_online_status" boolean DEFAULT true,
    "show_last_active" boolean DEFAULT true,
    "haptic_feedback" boolean DEFAULT true,
    "sound_effects" boolean DEFAULT true,
    "language" "text" DEFAULT 'en'::"text",
    "timezone" "text" DEFAULT 'UTC'::"text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "user_settings_profile_visibility_check" CHECK (("profile_visibility" = ANY (ARRAY['public'::"text", 'connections'::"text", 'private'::"text"]))),
    CONSTRAINT "user_settings_theme_check" CHECK (("theme" = ANY (ARRAY['dark'::"text", 'light'::"text", 'system'::"text"])))
);


ALTER TABLE "public"."user_settings" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."v_event_analytics" AS
 SELECT "e"."id" AS "event_id",
    "e"."title",
    "e"."organizer_id",
    "e"."start_date",
    "e"."end_date",
    "e"."max_attendees",
    "e"."is_paid",
    "e"."price",
    "e"."current_attendees",
    "count"(DISTINCT "ea"."id") FILTER (WHERE ("ea"."status" = 'approved'::"text")) AS "confirmed_registrations",
    "count"(DISTINCT "ea"."id") FILTER (WHERE ("ea"."status" = 'pending'::"text")) AS "pending_registrations",
    "count"(DISTINCT "ea"."id") FILTER (WHERE ("ea"."status" = 'cancelled'::"text")) AS "cancelled_registrations",
    "count"(DISTINCT "ea"."id") AS "total_registrations",
    "count"(DISTINCT "ea"."id") FILTER (WHERE ("ea"."entry_time" IS NOT NULL)) AS "checked_in_count",
    "count"(DISTINCT "ea"."id") FILTER (WHERE ("ea"."exit_time" IS NOT NULL)) AS "checked_out_count",
    COALESCE("sum"("ea"."payment_amount") FILTER (WHERE ("ea"."payment_status" = 'completed'::"text")), (0)::numeric) AS "total_revenue",
        CASE
            WHEN ("e"."max_attendees" IS NULL) THEN NULL::numeric
            ELSE "round"(((("count"(DISTINCT "ea"."id") FILTER (WHERE ("ea"."status" = 'approved'::"text")))::numeric / ("e"."max_attendees")::numeric) * (100)::numeric), 1)
        END AS "capacity_percentage",
        CASE
            WHEN ("e"."status" = 'cancelled'::"text") THEN 'cancelled'::"text"
            WHEN ("now"() > "e"."end_date") THEN 'completed'::"text"
            WHEN ("now"() >= "e"."start_date") THEN 'ongoing'::"text"
            ELSE 'upcoming'::"text"
        END AS "event_status"
   FROM ("public"."events" "e"
     LEFT JOIN "public"."event_applications" "ea" ON (("ea"."event_id" = "e"."id")))
  GROUP BY "e"."id", "e"."title", "e"."organizer_id", "e"."start_date", "e"."end_date", "e"."max_attendees", "e"."is_paid", "e"."price", "e"."current_attendees", "e"."status";


ALTER VIEW "public"."v_event_analytics" OWNER TO "postgres";


ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."business_cards"
    ADD CONSTRAINT "business_cards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."business_cards"
    ADD CONSTRAINT "business_cards_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."chat_conversations"
    ADD CONSTRAINT "chat_conversations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."chat_messages"
    ADD CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."chats"
    ADD CONSTRAINT "chats_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."connection_requests"
    ADD CONSTRAINT "connection_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."connection_tags"
    ADD CONSTRAINT "connection_tags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."connections"
    ADD CONSTRAINT "connections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."credit_transactions"
    ADD CONSTRAINT "credit_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_applications"
    ADD CONSTRAINT "event_applications_entry_pass_code_key" UNIQUE ("entry_pass_code");



ALTER TABLE ONLY "public"."event_applications"
    ADD CONSTRAINT "event_applications_event_id_user_id_key" UNIQUE ("event_id", "user_id");



ALTER TABLE ONLY "public"."event_applications"
    ADD CONSTRAINT "event_applications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_editions"
    ADD CONSTRAINT "event_editions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_highlights"
    ADD CONSTRAINT "event_highlights_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_media"
    ADD CONSTRAINT "event_media_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_photos"
    ADD CONSTRAINT "event_photos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_registrations"
    ADD CONSTRAINT "event_registrations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_roles"
    ADD CONSTRAINT "event_roles_event_id_user_id_key" UNIQUE ("event_id", "user_id");



ALTER TABLE ONLY "public"."event_roles"
    ADD CONSTRAINT "event_roles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_staff"
    ADD CONSTRAINT "event_staff_event_id_user_id_key" UNIQUE ("event_id", "user_id");



ALTER TABLE ONLY "public"."event_staff"
    ADD CONSTRAINT "event_staff_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feedback"
    ADD CONSTRAINT "feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."generated_websites"
    ADD CONSTRAINT "generated_websites_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."network_interactions"
    ADD CONSTRAINT "network_interactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nex_id_tracker"
    ADD CONSTRAINT "nex_id_tracker_pkey" PRIMARY KEY ("lock_id");



ALTER TABLE ONLY "public"."notification_log"
    ADD CONSTRAINT "notification_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."notification_queue"
    ADD CONSTRAINT "notification_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_orders"
    ADD CONSTRAINT "payment_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_orders"
    ADD CONSTRAINT "payment_orders_razorpay_order_id_key" UNIQUE ("razorpay_order_id");



ALTER TABLE ONLY "public"."payment_refunds"
    ADD CONSTRAINT "payment_refunds_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_refunds"
    ADD CONSTRAINT "payment_refunds_razorpay_refund_id_key" UNIQUE ("razorpay_refund_id");



ALTER TABLE ONLY "public"."payment_transactions"
    ADD CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."portfolio_items"
    ADD CONSTRAINT "portfolio_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_nex_id_key" UNIQUE ("nex_id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_username_key" UNIQUE ("username");



ALTER TABLE ONLY "public"."push_tokens"
    ADD CONSTRAINT "push_tokens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."push_tokens"
    ADD CONSTRAINT "push_tokens_user_id_token_key" UNIQUE ("user_id", "token");



ALTER TABLE ONLY "public"."site_configs"
    ADD CONSTRAINT "site_configs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."site_configs"
    ADD CONSTRAINT "site_configs_username_key" UNIQUE ("username");



ALTER TABLE ONLY "public"."tags"
    ADD CONSTRAINT "tags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."templates"
    ADD CONSTRAINT "templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."chats"
    ADD CONSTRAINT "unique_chat" UNIQUE ("user1_id", "user2_id");



ALTER TABLE ONLY "public"."connections"
    ADD CONSTRAINT "unique_connection" UNIQUE ("user_id", "connected_user_id");



ALTER TABLE ONLY "public"."connection_tags"
    ADD CONSTRAINT "unique_connection_tag" UNIQUE ("connection_id", "tag_id");



ALTER TABLE ONLY "public"."event_registrations"
    ADD CONSTRAINT "unique_registration" UNIQUE ("event_id", "user_id");



ALTER TABLE ONLY "public"."connection_requests"
    ADD CONSTRAINT "unique_request" UNIQUE ("sender_id", "receiver_id");



ALTER TABLE ONLY "public"."tags"
    ADD CONSTRAINT "unique_user_tag" UNIQUE ("user_id", "name");



ALTER TABLE ONLY "public"."user_favorites"
    ADD CONSTRAINT "user_favorites_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_portfolio"
    ADD CONSTRAINT "user_portfolio_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_session_token_key" UNIQUE ("session_token");



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_key" UNIQUE ("user_id");



CREATE INDEX "idx_api_keys_active" ON "public"."api_keys" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_api_keys_prefix" ON "public"."api_keys" USING "btree" ("key_prefix");



CREATE INDEX "idx_api_keys_user_id" ON "public"."api_keys" USING "btree" ("user_id");



CREATE INDEX "idx_audit_action" ON "public"."audit_logs" USING "btree" ("action");



CREATE INDEX "idx_audit_created_at" ON "public"."audit_logs" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_audit_resource" ON "public"."audit_logs" USING "btree" ("resource_type", "resource_id");



CREATE INDEX "idx_audit_user_id" ON "public"."audit_logs" USING "btree" ("user_id");



CREATE INDEX "idx_chats_last_message" ON "public"."chats" USING "btree" ("last_message_at" DESC);



CREATE INDEX "idx_chats_user1" ON "public"."chats" USING "btree" ("user1_id");



CREATE INDEX "idx_chats_user2" ON "public"."chats" USING "btree" ("user2_id");



CREATE INDEX "idx_connections_bidirectional" ON "public"."connections" USING "btree" ("user_id", "connected_user_id");



CREATE INDEX "idx_connections_connected" ON "public"."connections" USING "btree" ("connected_user_id");



CREATE INDEX "idx_connections_connected_user_id" ON "public"."connections" USING "btree" ("connected_user_id");



CREATE INDEX "idx_connections_status" ON "public"."connections" USING "btree" ("status");



CREATE INDEX "idx_connections_strength" ON "public"."connections" USING "btree" ("relationship_strength" DESC);



CREATE INDEX "idx_connections_user" ON "public"."connections" USING "btree" ("user_id");



CREATE INDEX "idx_connections_user_id" ON "public"."connections" USING "btree" ("user_id");



CREATE INDEX "idx_conversations_active" ON "public"."chat_conversations" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_conversations_user_id" ON "public"."chat_conversations" USING "btree" ("user_id");



CREATE INDEX "idx_conversations_website_id" ON "public"."chat_conversations" USING "btree" ("website_id");



CREATE INDEX "idx_event_applications_entry" ON "public"."event_applications" USING "btree" ("event_id", "entry_time") WHERE ("entry_time" IS NOT NULL);



CREATE INDEX "idx_event_applications_event" ON "public"."event_applications" USING "btree" ("event_id");



CREATE INDEX "idx_event_applications_event_status" ON "public"."event_applications" USING "btree" ("event_id", "status");



CREATE INDEX "idx_event_applications_pass" ON "public"."event_applications" USING "btree" ("entry_pass_code");



CREATE INDEX "idx_event_applications_user" ON "public"."event_applications" USING "btree" ("user_id");



CREATE INDEX "idx_event_apps_event" ON "public"."event_applications" USING "btree" ("event_id");



CREATE INDEX "idx_event_apps_pass" ON "public"."event_applications" USING "btree" ("entry_pass_code");



CREATE INDEX "idx_event_apps_user" ON "public"."event_applications" USING "btree" ("user_id");



CREATE INDEX "idx_event_editions_parent" ON "public"."event_editions" USING "btree" ("parent_event_id");



CREATE INDEX "idx_event_highlights_event" ON "public"."event_highlights" USING "btree" ("event_id");



CREATE INDEX "idx_event_media_event" ON "public"."event_media" USING "btree" ("event_id");



CREATE INDEX "idx_event_media_featured" ON "public"."event_media" USING "btree" ("is_featured") WHERE ("is_featured" = true);



CREATE INDEX "idx_event_media_order" ON "public"."event_media" USING "btree" ("event_id", "display_order");



CREATE INDEX "idx_event_media_type" ON "public"."event_media" USING "btree" ("media_type");



CREATE INDEX "idx_event_photos_event" ON "public"."event_photos" USING "btree" ("event_id");



CREATE INDEX "idx_event_roles_event" ON "public"."event_roles" USING "btree" ("event_id");



CREATE INDEX "idx_event_roles_role" ON "public"."event_roles" USING "btree" ("role");



CREATE INDEX "idx_event_roles_user" ON "public"."event_roles" USING "btree" ("user_id");



CREATE INDEX "idx_event_staff_event" ON "public"."event_staff" USING "btree" ("event_id");



CREATE INDEX "idx_event_staff_status" ON "public"."event_staff" USING "btree" ("status");



CREATE INDEX "idx_event_staff_user" ON "public"."event_staff" USING "btree" ("user_id");



CREATE INDEX "idx_events_date" ON "public"."events" USING "btree" ("start_date");



CREATE INDEX "idx_events_location" ON "public"."events" USING "btree" ("city", "country");



CREATE INDEX "idx_events_organizer" ON "public"."events" USING "btree" ("organizer_id");



CREATE INDEX "idx_events_status" ON "public"."events" USING "btree" ("status");



CREATE INDEX "idx_favorites_template" ON "public"."user_favorites" USING "btree" ("template_id") WHERE ("template_id" IS NOT NULL);



CREATE INDEX "idx_favorites_user_id" ON "public"."user_favorites" USING "btree" ("user_id");



CREATE INDEX "idx_favorites_website" ON "public"."user_favorites" USING "btree" ("website_id") WHERE ("website_id" IS NOT NULL);



CREATE INDEX "idx_feedback_priority" ON "public"."feedback" USING "btree" ("priority");



CREATE INDEX "idx_feedback_status" ON "public"."feedback" USING "btree" ("status");



CREATE INDEX "idx_feedback_type" ON "public"."feedback" USING "btree" ("type");



CREATE INDEX "idx_feedback_user_id" ON "public"."feedback" USING "btree" ("user_id");



CREATE INDEX "idx_interactions_type" ON "public"."network_interactions" USING "btree" ("interaction_type");



CREATE INDEX "idx_interactions_user" ON "public"."network_interactions" USING "btree" ("user_id", "target_user_id");



CREATE INDEX "idx_messages_chat" ON "public"."messages" USING "btree" ("chat_id", "created_at" DESC);



CREATE INDEX "idx_messages_conversation_id" ON "public"."chat_messages" USING "btree" ("conversation_id");



CREATE INDEX "idx_messages_created_at" ON "public"."chat_messages" USING "btree" ("created_at");



CREATE INDEX "idx_messages_sender" ON "public"."messages" USING "btree" ("sender_id");



CREATE INDEX "idx_messages_user_id" ON "public"."chat_messages" USING "btree" ("user_id");



CREATE INDEX "idx_notif_log_sent" ON "public"."notification_log" USING "btree" ("sent_at");



CREATE INDEX "idx_notif_log_user" ON "public"."notification_log" USING "btree" ("user_id");



CREATE INDEX "idx_notif_prefs_user" ON "public"."notification_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_notif_queue_status" ON "public"."notification_queue" USING "btree" ("status", "scheduled_for");



CREATE INDEX "idx_notif_queue_user" ON "public"."notification_queue" USING "btree" ("user_id");



CREATE INDEX "idx_notifications_created" ON "public"."notifications" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_notifications_read" ON "public"."notifications" USING "btree" ("is_read");



CREATE INDEX "idx_notifications_user" ON "public"."notifications" USING "btree" ("user_id", "is_read");



CREATE INDEX "idx_payment_orders_razorpay" ON "public"."payment_orders" USING "btree" ("razorpay_order_id");



CREATE INDEX "idx_payment_orders_status" ON "public"."payment_orders" USING "btree" ("status");



CREATE INDEX "idx_payment_orders_user" ON "public"."payment_orders" USING "btree" ("user_id");



CREATE INDEX "idx_payment_trans_order" ON "public"."payment_transactions" USING "btree" ("order_id");



CREATE INDEX "idx_portfolio_content_type" ON "public"."portfolio_items" USING "btree" ("content_type");



CREATE INDEX "idx_portfolio_created_at" ON "public"."portfolio_items" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_portfolio_user_id" ON "public"."portfolio_items" USING "btree" ("user_id");



CREATE INDEX "idx_profiles_category" ON "public"."profiles" USING "btree" ("professional_category");



CREATE INDEX "idx_profiles_full_name_trgm" ON "public"."profiles" USING "gin" ("full_name" "public"."gin_trgm_ops");



CREATE INDEX "idx_profiles_location" ON "public"."profiles" USING "btree" ("city", "country");



CREATE INDEX "idx_profiles_nex_id" ON "public"."profiles" USING "btree" ("nex_id");



CREATE INDEX "idx_profiles_skills" ON "public"."profiles" USING "gin" ("skills");



CREATE INDEX "idx_profiles_username" ON "public"."profiles" USING "btree" ("username");



CREATE INDEX "idx_push_tokens_active" ON "public"."push_tokens" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_push_tokens_user" ON "public"."push_tokens" USING "btree" ("user_id");



CREATE INDEX "idx_refunds_order" ON "public"."payment_refunds" USING "btree" ("order_id");



CREATE INDEX "idx_registrations_event" ON "public"."event_registrations" USING "btree" ("event_id");



CREATE INDEX "idx_registrations_user" ON "public"."event_registrations" USING "btree" ("user_id");



CREATE INDEX "idx_requests_lookup" ON "public"."connection_requests" USING "btree" ("sender_id", "receiver_id");



CREATE INDEX "idx_requests_receiver" ON "public"."connection_requests" USING "btree" ("receiver_id", "status");



CREATE INDEX "idx_requests_receiver_id" ON "public"."connection_requests" USING "btree" ("receiver_id");



CREATE INDEX "idx_requests_sender_id" ON "public"."connection_requests" USING "btree" ("sender_id");



CREATE INDEX "idx_requests_status" ON "public"."connection_requests" USING "btree" ("status");



CREATE INDEX "idx_sessions_active" ON "public"."user_sessions" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_sessions_token" ON "public"."user_sessions" USING "btree" ("session_token");



CREATE INDEX "idx_sessions_user_id" ON "public"."user_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_templates_active" ON "public"."templates" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_templates_category" ON "public"."templates" USING "btree" ("category");



CREATE INDEX "idx_templates_featured" ON "public"."templates" USING "btree" ("is_featured") WHERE ("is_featured" = true);



CREATE INDEX "idx_transactions_created_at" ON "public"."credit_transactions" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_transactions_type" ON "public"."credit_transactions" USING "btree" ("type");



CREATE INDEX "idx_transactions_user_id" ON "public"."credit_transactions" USING "btree" ("user_id");



CREATE INDEX "idx_user_portfolio_featured" ON "public"."user_portfolio" USING "btree" ("user_id", "is_featured") WHERE ("is_featured" = true);



CREATE INDEX "idx_user_portfolio_order" ON "public"."user_portfolio" USING "btree" ("user_id", "display_order");



CREATE INDEX "idx_user_portfolio_user_id" ON "public"."user_portfolio" USING "btree" ("user_id");



CREATE INDEX "idx_websites_created_at" ON "public"."generated_websites" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_websites_published" ON "public"."generated_websites" USING "btree" ("is_published") WHERE ("is_published" = true);



CREATE INDEX "idx_websites_status" ON "public"."generated_websites" USING "btree" ("status");



CREATE INDEX "idx_websites_user_id" ON "public"."generated_websites" USING "btree" ("user_id");



CREATE OR REPLACE TRIGGER "enforce_payment_check" BEFORE INSERT ON "public"."event_applications" FOR EACH ROW EXECUTE FUNCTION "public"."check_paid_event_registration"();



CREATE OR REPLACE TRIGGER "on_business_cards_updated" BEFORE UPDATE ON "public"."business_cards" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "on_chats_updated" BEFORE UPDATE ON "public"."chats" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "on_events_updated" BEFORE UPDATE ON "public"."events" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "on_interaction_created" AFTER INSERT ON "public"."network_interactions" FOR EACH ROW EXECUTE FUNCTION "public"."update_relationship_strength"();



CREATE OR REPLACE TRIGGER "on_profiles_updated" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "on_settings_updated" BEFORE UPDATE ON "public"."user_settings" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "trg_auto_nex_id" BEFORE INSERT ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."trigger_set_nex_id"();



CREATE OR REPLACE TRIGGER "trigger_assign_nex_id" BEFORE INSERT ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."generate_nex_id"();



CREATE OR REPLACE TRIGGER "trigger_auto_chairman" AFTER INSERT ON "public"."events" FOR EACH ROW EXECUTE FUNCTION "public"."auto_create_event_chairman"();



ALTER TABLE ONLY "public"."business_cards"
    ADD CONSTRAINT "business_cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."chat_conversations"
    ADD CONSTRAINT "chat_conversations_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "public"."generated_websites"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."chat_messages"
    ADD CONSTRAINT "chat_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."chat_conversations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."chats"
    ADD CONSTRAINT "chats_user1_id_fkey" FOREIGN KEY ("user1_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."chats"
    ADD CONSTRAINT "chats_user2_id_fkey" FOREIGN KEY ("user2_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."connection_requests"
    ADD CONSTRAINT "connection_requests_receiver_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."connection_requests"
    ADD CONSTRAINT "connection_requests_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."connection_tags"
    ADD CONSTRAINT "connection_tags_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "public"."connections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."connection_tags"
    ADD CONSTRAINT "connection_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."connections"
    ADD CONSTRAINT "connections_connected_user_id_fkey" FOREIGN KEY ("connected_user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."connections"
    ADD CONSTRAINT "connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_applications"
    ADD CONSTRAINT "event_applications_attendance_marked_by_fkey" FOREIGN KEY ("attendance_marked_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."event_applications"
    ADD CONSTRAINT "event_applications_cancelled_by_fkey" FOREIGN KEY ("cancelled_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."event_editions"
    ADD CONSTRAINT "event_editions_parent_event_id_fkey" FOREIGN KEY ("parent_event_id") REFERENCES "public"."events"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."event_highlights"
    ADD CONSTRAINT "event_highlights_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_media"
    ADD CONSTRAINT "event_media_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_media"
    ADD CONSTRAINT "event_media_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."event_photos"
    ADD CONSTRAINT "event_photos_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_photos"
    ADD CONSTRAINT "event_photos_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."event_registrations"
    ADD CONSTRAINT "event_registrations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_registrations"
    ADD CONSTRAINT "event_registrations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_roles"
    ADD CONSTRAINT "event_roles_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."event_roles"
    ADD CONSTRAINT "event_roles_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_roles"
    ADD CONSTRAINT "event_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_staff"
    ADD CONSTRAINT "event_staff_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_staff"
    ADD CONSTRAINT "event_staff_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."event_staff"
    ADD CONSTRAINT "event_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."generated_websites"
    ADD CONSTRAINT "generated_websites_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."generated_websites"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_chat_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "public"."chats"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_shared_card_id_fkey" FOREIGN KEY ("shared_card_id") REFERENCES "public"."business_cards"("id");



ALTER TABLE ONLY "public"."network_interactions"
    ADD CONSTRAINT "network_interactions_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id");



ALTER TABLE ONLY "public"."network_interactions"
    ADD CONSTRAINT "network_interactions_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."network_interactions"
    ADD CONSTRAINT "network_interactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_log"
    ADD CONSTRAINT "notification_log_push_token_id_fkey" FOREIGN KEY ("push_token_id") REFERENCES "public"."push_tokens"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."notification_log"
    ADD CONSTRAINT "notification_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_queue"
    ADD CONSTRAINT "notification_queue_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_related_chat_id_fkey" FOREIGN KEY ("related_chat_id") REFERENCES "public"."chats"("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_related_event_id_fkey" FOREIGN KEY ("related_event_id") REFERENCES "public"."events"("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_related_user_id_fkey" FOREIGN KEY ("related_user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_orders"
    ADD CONSTRAINT "payment_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_refunds"
    ADD CONSTRAINT "payment_refunds_initiated_by_fkey" FOREIGN KEY ("initiated_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."payment_refunds"
    ADD CONSTRAINT "payment_refunds_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."payment_orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_transactions"
    ADD CONSTRAINT "payment_transactions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."payment_orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."portfolio_items"
    ADD CONSTRAINT "portfolio_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."push_tokens"
    ADD CONSTRAINT "push_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tags"
    ADD CONSTRAINT "tags_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_favorites"
    ADD CONSTRAINT "user_favorites_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_favorites"
    ADD CONSTRAINT "user_favorites_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "public"."generated_websites"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_portfolio"
    ADD CONSTRAINT "user_portfolio_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



CREATE POLICY "Anyone can view active templates" ON "public"."templates" FOR SELECT USING (("is_active" = true));



CREATE POLICY "Anyone can view event editions" ON "public"."event_editions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Anyone can view event highlights" ON "public"."event_highlights" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Anyone can view event media" ON "public"."event_media" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_media"."event_id") AND (("e"."is_public" = true) OR ("e"."organizer_id" = "auth"."uid"()))))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_media"."event_id") AND ("er"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Anyone can view event photos" ON "public"."event_photos" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Anyone can view visible event media" ON "public"."event_media" FOR SELECT TO "authenticated" USING (("is_visible" = true));



CREATE POLICY "Auth users can insert media" ON "public"."event_media" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Cards are viewable by everyone" ON "public"."business_cards" FOR SELECT USING (true);



CREATE POLICY "Organizers can manage editions" ON "public"."event_editions" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_editions"."parent_event_id") AND ("e"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "Public portfolios are viewable by everyone" ON "public"."user_portfolio" FOR SELECT USING (true);



CREATE POLICY "Public profiles are viewable by everyone" ON "public"."site_configs" FOR SELECT USING (true);



CREATE POLICY "Public read access" ON "public"."site_configs" FOR SELECT USING (true);



CREATE POLICY "Staff can delete event media" ON "public"."event_media" FOR DELETE USING (((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_media"."event_id") AND ("e"."organizer_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_media"."event_id") AND ("er"."user_id" = "auth"."uid"()) AND ("er"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text"])))))));



CREATE POLICY "Staff can insert event media" ON "public"."event_media" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_media"."event_id") AND ("e"."organizer_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_media"."event_id") AND ("er"."user_id" = "auth"."uid"()) AND ("er"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text"])))))));



CREATE POLICY "Staff can manage event media" ON "public"."event_media" TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_media"."event_id") AND ("e"."organizer_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_media"."event_id") AND ("er"."user_id" = "auth"."uid"()) AND ("er"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text"])))))));



CREATE POLICY "Staff can manage highlights" ON "public"."event_highlights" TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_highlights"."event_id") AND ("e"."organizer_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_highlights"."event_id") AND ("er"."user_id" = "auth"."uid"()) AND ("er"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text"])))))));



CREATE POLICY "Staff can manage media" ON "public"."event_media" TO "authenticated" USING ((("uploaded_by" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_media"."event_id") AND ("er"."user_id" = "auth"."uid"()) AND ("er"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text"])))))));



CREATE POLICY "Staff can manage photos" ON "public"."event_photos" TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM "public"."events"
  WHERE (("events"."id" = "event_photos"."event_id") AND ("events"."organizer_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles"
  WHERE (("event_roles"."event_id" = "event_photos"."event_id") AND ("event_roles"."user_id" = "auth"."uid"()) AND ("event_roles"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text"])))))));



CREATE POLICY "Staff can update event media" ON "public"."event_media" FOR UPDATE USING (((EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_media"."event_id") AND ("e"."organizer_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."event_roles" "er"
  WHERE (("er"."event_id" = "event_media"."event_id") AND ("er"."user_id" = "auth"."uid"()) AND ("er"."role" = ANY (ARRAY['chairman'::"text", 'coordinator'::"text", 'organizer'::"text"])))))));



CREATE POLICY "System can insert notifications" ON "public"."notifications" FOR INSERT WITH CHECK (true);



CREATE POLICY "Users can create chats" ON "public"."chats" FOR INSERT WITH CHECK ((("auth"."uid"() = "user1_id") OR ("auth"."uid"() = "user2_id")));



CREATE POLICY "Users can delete own portfolio items" ON "public"."portfolio_items" FOR DELETE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can delete own portfolio items" ON "public"."user_portfolio" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their requests" ON "public"."connection_requests" FOR DELETE USING (("auth"."uid"() = "sender_id"));



CREATE POLICY "Users can insert own payments" ON "public"."payments" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own portfolio items" ON "public"."portfolio_items" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can insert own portfolio items" ON "public"."user_portfolio" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can log interactions" ON "public"."network_interactions" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage own card" ON "public"."business_cards" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage own connection tags" ON "public"."connection_tags" USING ((EXISTS ( SELECT 1
   FROM "public"."connections" "c"
  WHERE (("c"."id" = "connection_tags"."connection_id") AND ("c"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage own connections" ON "public"."connections" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage own portfolio" ON "public"."site_configs" USING (((("auth"."uid"())::"text" = "username") OR ("auth"."uid"() IS NOT NULL)));



CREATE POLICY "Users can manage own settings" ON "public"."user_settings" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage own tags" ON "public"."tags" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own API keys" ON "public"."api_keys" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own conversations" ON "public"."chat_conversations" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own favorites" ON "public"."user_favorites" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own feedback" ON "public"."feedback" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own messages" ON "public"."chat_messages" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own sessions" ON "public"."user_sessions" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own websites" ON "public"."generated_websites" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can register for events" ON "public"."event_registrations" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can send connection requests" ON "public"."connection_requests" FOR INSERT TO "authenticated" WITH CHECK (("sender_id" = "auth"."uid"()));



CREATE POLICY "Users can send messages" ON "public"."messages" FOR INSERT WITH CHECK (("auth"."uid"() = "sender_id"));



CREATE POLICY "Users can send requests" ON "public"."connection_requests" FOR INSERT WITH CHECK (("auth"."uid"() = "sender_id"));



CREATE POLICY "Users can update own chats" ON "public"."chats" FOR UPDATE USING ((("auth"."uid"() = "user1_id") OR ("auth"."uid"() = "user2_id")));



CREATE POLICY "Users can update own messages" ON "public"."messages" FOR UPDATE USING (("auth"."uid"() = "sender_id"));



CREATE POLICY "Users can update own notifications" ON "public"."notifications" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own payments" ON "public"."payments" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own portfolio items" ON "public"."portfolio_items" FOR UPDATE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own portfolio items" ON "public"."user_portfolio" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own registration" ON "public"."event_registrations" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update received requests" ON "public"."connection_requests" FOR UPDATE TO "authenticated" USING (("receiver_id" = "auth"."uid"()));



CREATE POLICY "Users can update requests they're involved in" ON "public"."connection_requests" FOR UPDATE USING ((("auth"."uid"() = "sender_id") OR ("auth"."uid"() = "receiver_id")));



CREATE POLICY "Users can update their own notifications" ON "public"."notifications" FOR UPDATE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update their requests" ON "public"."connection_requests" FOR UPDATE USING ((("auth"."uid"() = "sender_id") OR ("auth"."uid"() = "receiver_id")));



CREATE POLICY "Users can view messages in their chats" ON "public"."messages" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."chats" "c"
  WHERE (("c"."id" = "messages"."chat_id") AND (("c"."user1_id" = "auth"."uid"()) OR ("c"."user2_id" = "auth"."uid"()))))));



CREATE POLICY "Users can view own chats" ON "public"."chats" FOR SELECT USING ((("auth"."uid"() = "user1_id") OR ("auth"."uid"() = "user2_id")));



CREATE POLICY "Users can view own connections" ON "public"."connections" FOR SELECT USING ((("auth"."uid"() = "user_id") OR ("auth"."uid"() = "connected_user_id")));



CREATE POLICY "Users can view own interactions" ON "public"."network_interactions" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view own notifications" ON "public"."notifications" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view own payments" ON "public"."payments" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view public portfolio items" ON "public"."portfolio_items" FOR SELECT USING ((("is_visible" = true) OR ("user_id" = "auth"."uid"())));



CREATE POLICY "Users can view registrations" ON "public"."event_registrations" FOR SELECT USING ((("auth"."uid"() = "user_id") OR (EXISTS ( SELECT 1
   FROM "public"."events" "e"
  WHERE (("e"."id" = "event_registrations"."event_id") AND ("e"."organizer_id" = "auth"."uid"()))))));



CREATE POLICY "Users can view requests they're involved in" ON "public"."connection_requests" FOR SELECT USING ((("auth"."uid"() = "sender_id") OR ("auth"."uid"() = "receiver_id")));



CREATE POLICY "Users can view their connection requests" ON "public"."connection_requests" FOR SELECT TO "authenticated" USING ((("sender_id" = "auth"."uid"()) OR ("receiver_id" = "auth"."uid"())));



CREATE POLICY "Users can view their own audit logs" ON "public"."audit_logs" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own notifications" ON "public"."notifications" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own transactions" ON "public"."credit_transactions" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their requests" ON "public"."connection_requests" FOR SELECT USING ((("auth"."uid"() = "sender_id") OR ("auth"."uid"() = "receiver_id")));



ALTER TABLE "public"."api_keys" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "applications_insert" ON "public"."event_applications" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "applications_select" ON "public"."event_applications" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR ("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "applications_update" ON "public"."event_applications" FOR UPDATE USING ((("user_id" = "auth"."uid"()) OR ("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "apps_delete_own" ON "public"."event_applications" FOR DELETE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "apps_insert" ON "public"."event_applications" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "apps_select_own" ON "public"."event_applications" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "apps_select_staff" ON "public"."event_applications" FOR SELECT USING ("public"."is_event_staff"("event_id"));



CREATE POLICY "apps_update_staff" ON "public"."event_applications" FOR UPDATE USING ("public"."is_event_staff"("event_id"));



ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."business_cards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."chat_conversations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."chat_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."chats" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."connection_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."connection_tags" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."connections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."credit_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_applications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_editions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_highlights" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_media" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_photos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_registrations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_roles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_staff" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "event_staff_delete" ON "public"."event_staff" FOR DELETE USING (("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."organizer_id" = "auth"."uid"()))));



CREATE POLICY "event_staff_insert" ON "public"."event_staff" FOR INSERT WITH CHECK (("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."organizer_id" = "auth"."uid"()))));



CREATE POLICY "event_staff_select" ON "public"."event_staff" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR ("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."organizer_id" = "auth"."uid"())))));



CREATE POLICY "event_staff_update" ON "public"."event_staff" FOR UPDATE USING ((("user_id" = "auth"."uid"()) OR ("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."organizer_id" = "auth"."uid"())))));



ALTER TABLE "public"."events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "events_delete" ON "public"."events" FOR DELETE USING (("organizer_id" = "auth"."uid"()));



CREATE POLICY "events_insert" ON "public"."events" FOR INSERT WITH CHECK ((("organizer_id" = "auth"."uid"()) AND "public"."is_event_organizer"()));



CREATE POLICY "events_select" ON "public"."events" FOR SELECT USING ((("is_public" = true) OR ("organizer_id" = "auth"."uid"()) OR "public"."is_event_staff"("id")));



CREATE POLICY "events_update" ON "public"."events" FOR UPDATE USING ((("organizer_id" = "auth"."uid"()) OR "public"."is_event_staff"("id")));



ALTER TABLE "public"."feedback" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."generated_websites" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."network_interactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notif_log_select" ON "public"."notification_log" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "notif_prefs_own" ON "public"."notification_preferences" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "notif_queue_select" ON "public"."notification_queue" FOR SELECT USING (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."notification_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notification_preferences" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notification_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "orders_own_insert" ON "public"."payment_orders" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "orders_own_select" ON "public"."payment_orders" FOR SELECT USING (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."payment_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payment_refunds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payment_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."portfolio_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_insert_policy" ON "public"."profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "profiles_select_policy" ON "public"."profiles" FOR SELECT USING ((("is_public" = true) OR ("auth"."uid"() = "id")));



CREATE POLICY "profiles_update_policy" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));



ALTER TABLE "public"."push_tokens" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "push_tokens_own" ON "public"."push_tokens" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "refunds_own" ON "public"."payment_refunds" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."payment_orders"
  WHERE (("payment_orders"."id" = "payment_refunds"."order_id") AND ("payment_orders"."user_id" = "auth"."uid"())))));



CREATE POLICY "roles_manage" ON "public"."event_roles" USING (((EXISTS ( SELECT 1
   FROM "public"."events"
  WHERE (("events"."id" = "event_roles"."event_id") AND ("events"."organizer_id" = "auth"."uid"())))) OR ("public"."get_user_event_role"("event_id") = 'chairman'::"text")));



CREATE POLICY "roles_select" ON "public"."event_roles" FOR SELECT USING (true);



ALTER TABLE "public"."site_configs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."tags" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "transactions_own" ON "public"."payment_transactions" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."payment_orders"
  WHERE (("payment_orders"."id" = "payment_transactions"."order_id") AND ("payment_orders"."user_id" = "auth"."uid"())))));



ALTER TABLE "public"."user_favorites" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_portfolio" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_settings" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."chat_conversations";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."chat_messages";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."chats";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."connection_requests";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."connections";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."generated_websites";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."messages";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."notifications";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."profiles";



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_out"("public"."gtrgm") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_out"("public"."gtrgm") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_out"("public"."gtrgm") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_out"("public"."gtrgm") TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."accept_connection_request"("requester_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."accept_connection_request"("requester_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."accept_connection_request"("requester_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_credits"("p_user_id" "uuid", "p_amount" integer, "p_type" "text", "p_description" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_credits"("p_user_id" "uuid", "p_amount" integer, "p_type" "text", "p_description" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_credits"("p_user_id" "uuid", "p_amount" integer, "p_type" "text", "p_description" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_event_media"("p_event_id" "uuid", "p_media_url" "text", "p_media_type" "text", "p_title" "text", "p_description" "text", "p_thumbnail_url" "text", "p_duration_seconds" integer, "p_is_featured" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."add_event_media"("p_event_id" "uuid", "p_media_url" "text", "p_media_type" "text", "p_title" "text", "p_description" "text", "p_thumbnail_url" "text", "p_duration_seconds" integer, "p_is_featured" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_event_media"("p_event_id" "uuid", "p_media_url" "text", "p_media_type" "text", "p_title" "text", "p_description" "text", "p_thumbnail_url" "text", "p_duration_seconds" integer, "p_is_featured" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."add_message"("p_conversation_id" "uuid", "p_user_id" "uuid", "p_role" "text", "p_content" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_message"("p_conversation_id" "uuid", "p_user_id" "uuid", "p_role" "text", "p_content" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_message"("p_conversation_id" "uuid", "p_user_id" "uuid", "p_role" "text", "p_content" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_portfolio_item"("p_content_type" "text", "p_title" "text", "p_description" "text", "p_image_url" "text", "p_link_url" "text", "p_link_title" "text", "p_tags" "text"[], "p_additional_images" "text"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."add_portfolio_item"("p_content_type" "text", "p_title" "text", "p_description" "text", "p_image_url" "text", "p_link_url" "text", "p_link_title" "text", "p_tags" "text"[], "p_additional_images" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_portfolio_item"("p_content_type" "text", "p_title" "text", "p_description" "text", "p_image_url" "text", "p_link_url" "text", "p_link_title" "text", "p_tags" "text"[], "p_additional_images" "text"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."add_sample_connections"("user_uuid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."add_sample_connections"("user_uuid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_sample_connections"("user_uuid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."apply_to_event_v2"("p_event_id" "uuid", "p_message" "text", "p_answers" "jsonb", "p_payment_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."apply_to_event_v2"("p_event_id" "uuid", "p_message" "text", "p_answers" "jsonb", "p_payment_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."apply_to_event_v2"("p_event_id" "uuid", "p_message" "text", "p_answers" "jsonb", "p_payment_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."assign_event_role"("p_event_id" "uuid", "p_target_user_id" "uuid", "p_role" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."assign_event_role"("p_event_id" "uuid", "p_target_user_id" "uuid", "p_role" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."assign_event_role"("p_event_id" "uuid", "p_target_user_id" "uuid", "p_role" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."auto_create_event_chairman"() TO "anon";
GRANT ALL ON FUNCTION "public"."auto_create_event_chairman"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."auto_create_event_chairman"() TO "service_role";



GRANT ALL ON FUNCTION "public"."can_manage_event"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_manage_event"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_manage_event"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."cancel_event_and_notify"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."cancel_event_and_notify"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cancel_event_and_notify"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."cancel_event_registration"("p_application_id" "uuid", "p_reason" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."cancel_event_registration"("p_application_id" "uuid", "p_reason" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cancel_event_registration"("p_application_id" "uuid", "p_reason" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_paid_event_registration"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_paid_event_registration"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_paid_event_registration"() TO "service_role";



GRANT ALL ON FUNCTION "public"."check_registration_status"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."check_registration_status"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_registration_status"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."compute_event_status"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_cancelled" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."compute_event_status"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_cancelled" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_event_status"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_cancelled" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."confirm_event_payment"("p_application_id" "uuid", "p_payment_id" "text", "p_payment_amount" numeric) TO "anon";
GRANT ALL ON FUNCTION "public"."confirm_event_payment"("p_application_id" "uuid", "p_payment_id" "text", "p_payment_amount" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "public"."confirm_event_payment"("p_application_id" "uuid", "p_payment_id" "text", "p_payment_amount" numeric) TO "service_role";



GRANT ALL ON FUNCTION "public"."connect_user_to_others"("target_user_uuid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."connect_user_to_others"("target_user_uuid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."connect_user_to_others"("target_user_uuid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_connection"("target_user_id" "uuid", "connection_method" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_connection"("target_user_id" "uuid", "connection_method" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_connection"("target_user_id" "uuid", "connection_method" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_event_payment_order"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."create_event_payment_order"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_event_payment_order"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."delete_portfolio_item"("p_item_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."delete_portfolio_item"("p_item_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."delete_portfolio_item"("p_item_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."disconnect_connection"("p_connection_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."disconnect_connection"("p_connection_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."disconnect_connection"("p_connection_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."disconnect_user"("target_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."disconnect_user"("target_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."disconnect_user"("target_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_custom_nex_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."generate_custom_nex_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_custom_nex_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_nex_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."generate_nex_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_nex_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_connection_status"("target_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_connection_status"("target_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_connection_status"("target_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_connection_status_bidirectional"("val_my_id" "uuid", "val_their_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_connection_status_bidirectional"("val_my_id" "uuid", "val_their_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_connection_status_bidirectional"("val_my_id" "uuid", "val_their_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_connections_at_event"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_connections_at_event"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_connections_at_event"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_analytics"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_analytics"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_analytics"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_applications"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_applications"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_applications"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_attendees"("p_event_id" "uuid", "p_status" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_attendees"("p_event_id" "uuid", "p_status" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_attendees"("p_event_id" "uuid", "p_status" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_details"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_details"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_details"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_media"("p_event_id" "uuid", "p_media_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_media"("p_event_id" "uuid", "p_media_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_media"("p_event_id" "uuid", "p_media_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_permissions"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_permissions"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_permissions"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_registration_status"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_registration_status"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_registration_status"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_role"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_role"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_role"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_staff"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_staff"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_staff"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_staff_roles"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_staff_roles"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_staff_roles"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_tickets"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_tickets"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_tickets"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_notification_preferences"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_notification_preferences"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_notification_preferences"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_organizer_dashboard"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_organizer_dashboard"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_organizer_dashboard"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_payment_history"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_payment_history"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_payment_history"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_pending_staff_invites"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_pending_staff_invites"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_pending_staff_invites"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_event_role"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_event_role"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_event_role"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_portfolio"("p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_portfolio"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_portfolio"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_preferences"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_preferences"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_preferences"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_push_tokens"("p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_push_tokens"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_push_tokens"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."gin_extract_query_trgm"("text", "internal", smallint, "internal", "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gin_extract_query_trgm"("text", "internal", smallint, "internal", "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gin_extract_query_trgm"("text", "internal", smallint, "internal", "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gin_extract_query_trgm"("text", "internal", smallint, "internal", "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gin_extract_value_trgm"("text", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gin_extract_value_trgm"("text", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gin_extract_value_trgm"("text", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gin_extract_value_trgm"("text", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gin_trgm_consistent"("internal", smallint, "text", integer, "internal", "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gin_trgm_consistent"("internal", smallint, "text", integer, "internal", "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gin_trgm_consistent"("internal", smallint, "text", integer, "internal", "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gin_trgm_consistent"("internal", smallint, "text", integer, "internal", "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gin_trgm_triconsistent"("internal", smallint, "text", integer, "internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gin_trgm_triconsistent"("internal", smallint, "text", integer, "internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gin_trgm_triconsistent"("internal", smallint, "text", integer, "internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gin_trgm_triconsistent"("internal", smallint, "text", integer, "internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_consistent"("internal", "text", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_consistent"("internal", "text", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_consistent"("internal", "text", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_consistent"("internal", "text", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_decompress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_decompress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_decompress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_decompress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_distance"("internal", "text", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_distance"("internal", "text", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_distance"("internal", "text", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_distance"("internal", "text", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_options"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_options"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_options"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_options"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_same"("public"."gtrgm", "public"."gtrgm", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_same"("public"."gtrgm", "public"."gtrgm", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_same"("public"."gtrgm", "public"."gtrgm", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_same"("public"."gtrgm", "public"."gtrgm", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gtrgm_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gtrgm_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gtrgm_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gtrgm_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_connection_count"("user_id_1" "uuid", "user_id_2" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_connection_count"("user_id_1" "uuid", "user_id_2" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_connection_count"("user_id_1" "uuid", "user_id_2" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_scan_count"("row_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_scan_count"("row_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_scan_count"("row_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."instant_connect"("target_user_id" "uuid", "connection_method" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."instant_connect"("target_user_id" "uuid", "connection_method" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."instant_connect"("target_user_id" "uuid", "connection_method" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."invite_event_staff"("p_event_id" "uuid", "p_user_id" "uuid", "p_role" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."invite_event_staff"("p_event_id" "uuid", "p_user_id" "uuid", "p_role" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."invite_event_staff"("p_event_id" "uuid", "p_user_id" "uuid", "p_role" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_event_chairman"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_event_chairman"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_event_chairman"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_event_coordinator_or_above"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_event_coordinator_or_above"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_event_coordinator_or_above"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_event_organizer"("p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_event_organizer"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_event_organizer"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_event_staff_member"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_event_staff_member"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_event_staff_member"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."make_event_host"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."mark_event_entry"("p_application_id" "uuid", "p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."mark_event_entry"("p_application_id" "uuid", "p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."mark_event_entry"("p_application_id" "uuid", "p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."mark_event_exit"("p_application_id" "uuid", "p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."mark_event_exit"("p_application_id" "uuid", "p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."mark_event_exit"("p_application_id" "uuid", "p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."mark_notifications_read"("p_user_id" "uuid", "p_notification_ids" "uuid"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."mark_notifications_read"("p_user_id" "uuid", "p_notification_ids" "uuid"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."mark_notifications_read"("p_user_id" "uuid", "p_notification_ids" "uuid"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."promote_from_waitlist"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."promote_from_waitlist"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."promote_from_waitlist"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" json, "p_related_id" "uuid", "p_related_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" json, "p_related_id" "uuid", "p_related_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" json, "p_related_id" "uuid", "p_related_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" "jsonb", "p_reference_id" "uuid", "p_reference_type" "text", "p_scheduled_for" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" "jsonb", "p_reference_id" "uuid", "p_reference_type" "text", "p_scheduled_for" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."queue_notification"("p_user_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_data" "jsonb", "p_reference_id" "uuid", "p_reference_type" "text", "p_scheduled_for" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."register_for_event"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."register_for_event"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."register_for_event"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."register_for_event"("p_event_id" "uuid", "p_payment_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."register_for_event"("p_event_id" "uuid", "p_payment_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."register_for_event"("p_event_id" "uuid", "p_payment_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."register_push_token"("p_token" "text", "p_device_type" "text", "p_device_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."register_push_token"("p_token" "text", "p_device_type" "text", "p_device_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."register_push_token"("p_token" "text", "p_device_type" "text", "p_device_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."register_with_payment"("p_event_id" "uuid", "p_payment_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."register_with_payment"("p_event_id" "uuid", "p_payment_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."register_with_payment"("p_event_id" "uuid", "p_payment_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."remove_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_event_staff"("p_event_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."respond_staff_invite"("p_event_id" "uuid", "p_accept" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."respond_staff_invite"("p_event_id" "uuid", "p_accept" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."respond_staff_invite"("p_event_id" "uuid", "p_accept" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."save_website"("p_user_id" "uuid", "p_prompt" "text", "p_html_content" "text", "p_title" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."save_website"("p_user_id" "uuid", "p_prompt" "text", "p_html_content" "text", "p_title" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_website"("p_user_id" "uuid", "p_prompt" "text", "p_html_content" "text", "p_title" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."scan_event_qr"("p_event_id" "uuid", "p_entry_pass_code" "text", "p_scan_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."scan_event_qr"("p_event_id" "uuid", "p_entry_pass_code" "text", "p_scan_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."scan_event_qr"("p_event_id" "uuid", "p_entry_pass_code" "text", "p_scan_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."scan_ticket_qr"("p_event_id" "uuid", "p_entry_pass" "text", "p_scan_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."scan_ticket_qr"("p_event_id" "uuid", "p_entry_pass" "text", "p_scan_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."scan_ticket_qr"("p_event_id" "uuid", "p_entry_pass" "text", "p_scan_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."send_connection_request"("target_user_id" "uuid", "request_method" "text", "request_message" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."send_connection_request"("target_user_id" "uuid", "request_method" "text", "request_message" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."send_connection_request"("target_user_id" "uuid", "request_method" "text", "request_message" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_limit"(real) TO "postgres";
GRANT ALL ON FUNCTION "public"."set_limit"(real) TO "anon";
GRANT ALL ON FUNCTION "public"."set_limit"(real) TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_limit"(real) TO "service_role";



GRANT ALL ON FUNCTION "public"."show_limit"() TO "postgres";
GRANT ALL ON FUNCTION "public"."show_limit"() TO "anon";
GRANT ALL ON FUNCTION "public"."show_limit"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."show_limit"() TO "service_role";



GRANT ALL ON FUNCTION "public"."show_trgm"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."show_trgm"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."show_trgm"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."show_trgm"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."similarity"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."similarity"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."similarity"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."similarity"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."similarity_dist"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."similarity_dist"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."similarity_dist"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."similarity_dist"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."similarity_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."similarity_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."similarity_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."similarity_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."strict_word_similarity"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."strict_word_similarity"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."strict_word_similarity"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."strict_word_similarity"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."strict_word_similarity_commutator_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_commutator_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_commutator_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_commutator_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_commutator_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_commutator_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_commutator_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_commutator_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_dist_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."strict_word_similarity_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."strict_word_similarity_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."trigger_set_nex_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."trigger_set_nex_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trigger_set_nex_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."unregister_push_token"("p_token" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."unregister_push_token"("p_token" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."unregister_push_token"("p_token" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_event_status"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_event_status"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_event_status"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_notification_preferences"("p_preferences" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."update_notification_preferences"("p_preferences" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_notification_preferences"("p_preferences" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_relationship_strength"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_relationship_strength"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_relationship_strength"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_theme_preferences"("p_user_id" "uuid", "p_theme" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."update_theme_preferences"("p_user_id" "uuid", "p_theme" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_theme_preferences"("p_user_id" "uuid", "p_theme" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_user_settings"("p_user_id" "uuid", "p_settings" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."update_user_settings"("p_user_id" "uuid", "p_settings" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_user_settings"("p_user_id" "uuid", "p_settings" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."use_credits"("p_user_id" "uuid", "p_amount" integer, "p_description" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."use_credits"("p_user_id" "uuid", "p_amount" integer, "p_description" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."use_credits"("p_user_id" "uuid", "p_amount" integer, "p_description" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_entry_pass"("p_entry_pass_code" "text", "p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_entry_pass"("p_entry_pass_code" "text", "p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_entry_pass"("p_entry_pass_code" "text", "p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_payment"("p_order_id" "uuid", "p_razorpay_payment_id" "text", "p_razorpay_signature" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_payment"("p_order_id" "uuid", "p_razorpay_payment_id" "text", "p_razorpay_signature" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_payment"("p_order_id" "uuid", "p_razorpay_payment_id" "text", "p_razorpay_signature" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."word_similarity"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."word_similarity"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."word_similarity"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."word_similarity"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."word_similarity_commutator_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."word_similarity_commutator_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."word_similarity_commutator_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."word_similarity_commutator_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."word_similarity_dist_commutator_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."word_similarity_dist_commutator_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."word_similarity_dist_commutator_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."word_similarity_dist_commutator_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."word_similarity_dist_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."word_similarity_dist_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."word_similarity_dist_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."word_similarity_dist_op"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."word_similarity_op"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."word_similarity_op"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."word_similarity_op"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."word_similarity_op"("text", "text") TO "service_role";


















GRANT ALL ON TABLE "public"."api_keys" TO "anon";
GRANT ALL ON TABLE "public"."api_keys" TO "authenticated";
GRANT ALL ON TABLE "public"."api_keys" TO "service_role";



GRANT ALL ON TABLE "public"."audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";



GRANT ALL ON TABLE "public"."business_cards" TO "anon";
GRANT ALL ON TABLE "public"."business_cards" TO "authenticated";
GRANT ALL ON TABLE "public"."business_cards" TO "service_role";



GRANT ALL ON TABLE "public"."chat_conversations" TO "anon";
GRANT ALL ON TABLE "public"."chat_conversations" TO "authenticated";
GRANT ALL ON TABLE "public"."chat_conversations" TO "service_role";



GRANT ALL ON TABLE "public"."chat_messages" TO "anon";
GRANT ALL ON TABLE "public"."chat_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."chat_messages" TO "service_role";



GRANT ALL ON TABLE "public"."chats" TO "anon";
GRANT ALL ON TABLE "public"."chats" TO "authenticated";
GRANT ALL ON TABLE "public"."chats" TO "service_role";



GRANT ALL ON TABLE "public"."connection_requests" TO "anon";
GRANT ALL ON TABLE "public"."connection_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."connection_requests" TO "service_role";



GRANT ALL ON TABLE "public"."connection_tags" TO "anon";
GRANT ALL ON TABLE "public"."connection_tags" TO "authenticated";
GRANT ALL ON TABLE "public"."connection_tags" TO "service_role";



GRANT ALL ON TABLE "public"."connections" TO "anon";
GRANT ALL ON TABLE "public"."connections" TO "authenticated";
GRANT ALL ON TABLE "public"."connections" TO "service_role";



GRANT ALL ON TABLE "public"."credit_transactions" TO "anon";
GRANT ALL ON TABLE "public"."credit_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."credit_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."event_applications" TO "anon";
GRANT ALL ON TABLE "public"."event_applications" TO "authenticated";
GRANT ALL ON TABLE "public"."event_applications" TO "service_role";



GRANT ALL ON TABLE "public"."event_editions" TO "anon";
GRANT ALL ON TABLE "public"."event_editions" TO "authenticated";
GRANT ALL ON TABLE "public"."event_editions" TO "service_role";



GRANT ALL ON TABLE "public"."event_highlights" TO "anon";
GRANT ALL ON TABLE "public"."event_highlights" TO "authenticated";
GRANT ALL ON TABLE "public"."event_highlights" TO "service_role";



GRANT ALL ON TABLE "public"."event_media" TO "anon";
GRANT ALL ON TABLE "public"."event_media" TO "authenticated";
GRANT ALL ON TABLE "public"."event_media" TO "service_role";



GRANT ALL ON TABLE "public"."event_photos" TO "anon";
GRANT ALL ON TABLE "public"."event_photos" TO "authenticated";
GRANT ALL ON TABLE "public"."event_photos" TO "service_role";



GRANT ALL ON TABLE "public"."event_registrations" TO "anon";
GRANT ALL ON TABLE "public"."event_registrations" TO "authenticated";
GRANT ALL ON TABLE "public"."event_registrations" TO "service_role";



GRANT ALL ON TABLE "public"."event_roles" TO "anon";
GRANT ALL ON TABLE "public"."event_roles" TO "authenticated";
GRANT ALL ON TABLE "public"."event_roles" TO "service_role";



GRANT ALL ON TABLE "public"."event_staff" TO "anon";
GRANT ALL ON TABLE "public"."event_staff" TO "authenticated";
GRANT ALL ON TABLE "public"."event_staff" TO "service_role";



GRANT ALL ON TABLE "public"."events" TO "anon";
GRANT ALL ON TABLE "public"."events" TO "authenticated";
GRANT ALL ON TABLE "public"."events" TO "service_role";



GRANT ALL ON TABLE "public"."feedback" TO "anon";
GRANT ALL ON TABLE "public"."feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."feedback" TO "service_role";



GRANT ALL ON TABLE "public"."generated_websites" TO "anon";
GRANT ALL ON TABLE "public"."generated_websites" TO "authenticated";
GRANT ALL ON TABLE "public"."generated_websites" TO "service_role";



GRANT ALL ON TABLE "public"."messages" TO "anon";
GRANT ALL ON TABLE "public"."messages" TO "authenticated";
GRANT ALL ON TABLE "public"."messages" TO "service_role";



GRANT ALL ON TABLE "public"."network_interactions" TO "anon";
GRANT ALL ON TABLE "public"."network_interactions" TO "authenticated";
GRANT ALL ON TABLE "public"."network_interactions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."nex_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."nex_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."nex_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."nex_id_tracker" TO "anon";
GRANT ALL ON TABLE "public"."nex_id_tracker" TO "authenticated";
GRANT ALL ON TABLE "public"."nex_id_tracker" TO "service_role";



GRANT ALL ON TABLE "public"."notification_log" TO "anon";
GRANT ALL ON TABLE "public"."notification_log" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_log" TO "service_role";



GRANT ALL ON TABLE "public"."notification_preferences" TO "anon";
GRANT ALL ON TABLE "public"."notification_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."notification_queue" TO "anon";
GRANT ALL ON TABLE "public"."notification_queue" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_queue" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."payment_orders" TO "anon";
GRANT ALL ON TABLE "public"."payment_orders" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_orders" TO "service_role";



GRANT ALL ON TABLE "public"."payment_refunds" TO "anon";
GRANT ALL ON TABLE "public"."payment_refunds" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_refunds" TO "service_role";



GRANT ALL ON TABLE "public"."payment_transactions" TO "anon";
GRANT ALL ON TABLE "public"."payment_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."payments" TO "anon";
GRANT ALL ON TABLE "public"."payments" TO "authenticated";
GRANT ALL ON TABLE "public"."payments" TO "service_role";



GRANT ALL ON TABLE "public"."portfolio_items" TO "anon";
GRANT ALL ON TABLE "public"."portfolio_items" TO "authenticated";
GRANT ALL ON TABLE "public"."portfolio_items" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."push_tokens" TO "anon";
GRANT ALL ON TABLE "public"."push_tokens" TO "authenticated";
GRANT ALL ON TABLE "public"."push_tokens" TO "service_role";



GRANT ALL ON TABLE "public"."site_configs" TO "anon";
GRANT ALL ON TABLE "public"."site_configs" TO "authenticated";
GRANT ALL ON TABLE "public"."site_configs" TO "service_role";



GRANT ALL ON TABLE "public"."tags" TO "anon";
GRANT ALL ON TABLE "public"."tags" TO "authenticated";
GRANT ALL ON TABLE "public"."tags" TO "service_role";



GRANT ALL ON TABLE "public"."templates" TO "anon";
GRANT ALL ON TABLE "public"."templates" TO "authenticated";
GRANT ALL ON TABLE "public"."templates" TO "service_role";



GRANT ALL ON TABLE "public"."user_favorites" TO "anon";
GRANT ALL ON TABLE "public"."user_favorites" TO "authenticated";
GRANT ALL ON TABLE "public"."user_favorites" TO "service_role";



GRANT ALL ON TABLE "public"."user_portfolio" TO "anon";
GRANT ALL ON TABLE "public"."user_portfolio" TO "authenticated";
GRANT ALL ON TABLE "public"."user_portfolio" TO "service_role";



GRANT ALL ON TABLE "public"."user_sessions" TO "anon";
GRANT ALL ON TABLE "public"."user_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."user_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."user_settings" TO "anon";
GRANT ALL ON TABLE "public"."user_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."user_settings" TO "service_role";



GRANT ALL ON TABLE "public"."v_event_analytics" TO "anon";
GRANT ALL ON TABLE "public"."v_event_analytics" TO "authenticated";
GRANT ALL ON TABLE "public"."v_event_analytics" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































