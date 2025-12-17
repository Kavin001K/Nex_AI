-- ============================================
-- Fix Portfolio for Multiple Images
-- Date: 2024-12-17
-- Adds support for multiple images per portfolio item
-- ============================================

-- Add additional_images column for storing multiple images
ALTER TABLE user_portfolio
ADD COLUMN IF NOT EXISTS additional_images TEXT[] DEFAULT '{}';

-- ============================================
-- Update add_portfolio_item function to support multiple images
-- ============================================
DROP FUNCTION IF EXISTS add_portfolio_item(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]);

CREATE OR REPLACE FUNCTION add_portfolio_item(
    p_content_type TEXT,
    p_title TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_link_url TEXT DEFAULT NULL,
    p_link_title TEXT DEFAULT NULL,
    p_tags TEXT[] DEFAULT '{}',
    p_additional_images TEXT[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_item_id UUID;
    v_max_order INTEGER;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Get max display order
    SELECT COALESCE(MAX(display_order), 0) + 1 INTO v_max_order
    FROM user_portfolio WHERE user_id = v_user_id;
    
    -- Insert new item with additional images
    INSERT INTO user_portfolio (
        user_id, content_type, title, description,
        image_url, link_url, link_title, tags, display_order, additional_images
    )
    VALUES (
        v_user_id, p_content_type, p_title, p_description,
        p_image_url, p_link_url, p_link_title, p_tags, v_max_order, 
        COALESCE(p_additional_images, '{}')
    )
    RETURNING id INTO v_item_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'item_id', v_item_id
    );
END;
$$;

-- ============================================
-- Update get_user_portfolio to include additional images
-- ============================================
CREATE OR REPLACE FUNCTION get_user_portfolio(p_user_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_target_id UUID;
    v_items JSONB;
BEGIN
    v_target_id := COALESCE(p_user_id, auth.uid());
    
    IF v_target_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'User ID required');
    END IF;
    
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', id,
            'content_type', content_type,
            'title', title,
            'description', description,
            'image_url', image_url,
            'thumbnail_url', thumbnail_url,
            'additional_images', COALESCE(additional_images, '{}'),
            'link_url', link_url,
            'link_title', link_title,
            'tags', tags,
            'is_featured', is_featured,
            'view_count', view_count,
            'like_count', like_count,
            'created_at', created_at
        ) ORDER BY is_featured DESC, display_order ASC, created_at DESC
    ), '[]'::jsonb)
    INTO v_items
    FROM user_portfolio
    WHERE user_id = v_target_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'items', v_items,
        'count', jsonb_array_length(v_items)
    );
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION add_portfolio_item(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_portfolio(UUID) TO authenticated;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Portfolio multiple images support added successfully!';
END $$;
