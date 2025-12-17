-- ============================================
-- NEX AI - Enhanced Features Migration
-- Date: 2024-12-17
-- Features: Settings Sync, Theme Preferences, User Portfolio
-- ============================================

-- ============================================
-- 1. ADD COLUMNS TO PROFILES TABLE
-- ============================================

-- Add theme_preferences column for global app theming
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS theme_preferences JSONB DEFAULT '{
  "cardStyle": "modern",
  "cardTheme": "midnight",
  "fontStyle": "modern",
  "accentColor": "#6366f1"
}'::jsonb;

-- Add app_settings column for cloud-synced settings
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS app_settings JSONB DEFAULT '{
  "notifications": {
    "push": true,
    "email": true,
    "messages": true,
    "events": true,
    "connections": true
  },
  "privacy": {
    "profileVisibility": "public",
    "showOnlineStatus": true,
    "showLastActive": true
  },
  "preferences": {
    "hapticFeedback": true,
    "soundEffects": true,
    "darkMode": true
  }
}'::jsonb;

-- Add settings_updated_at for tracking changes
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS settings_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- ============================================
-- 2. CREATE USER PORTFOLIO TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS user_portfolio (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    
    -- Content type
    content_type TEXT NOT NULL CHECK (content_type IN ('image', 'link', 'project')),
    
    -- Media
    image_url TEXT,
    thumbnail_url TEXT,
    
    -- Link content
    link_url TEXT,
    link_title TEXT,
    link_description TEXT,
    link_preview_image TEXT,
    
    -- Common fields
    title TEXT,
    description TEXT,
    tags TEXT[] DEFAULT '{}',
    
    -- Display order
    display_order INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT false,
    
    -- Engagement
    view_count INTEGER DEFAULT 0,
    like_count INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_portfolio_user_id ON user_portfolio(user_id);
CREATE INDEX IF NOT EXISTS idx_user_portfolio_featured ON user_portfolio(user_id, is_featured) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS idx_user_portfolio_order ON user_portfolio(user_id, display_order);

-- ============================================
-- 3. ROW LEVEL SECURITY FOR PORTFOLIO
-- ============================================

ALTER TABLE user_portfolio ENABLE ROW LEVEL SECURITY;

-- Users can view all public portfolios
CREATE POLICY "Public portfolios are viewable by everyone"
ON user_portfolio FOR SELECT
USING (true);

-- Users can only insert their own portfolio items
CREATE POLICY "Users can insert own portfolio items"
ON user_portfolio FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can only update their own portfolio items
CREATE POLICY "Users can update own portfolio items"
ON user_portfolio FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Users can only delete their own portfolio items
CREATE POLICY "Users can delete own portfolio items"
ON user_portfolio FOR DELETE
USING (auth.uid() = user_id);

-- ============================================
-- 4. FUNCTIONS FOR SETTINGS MANAGEMENT
-- ============================================

-- Function to update user settings with timestamp
CREATE OR REPLACE FUNCTION update_user_settings(
    p_user_id UUID,
    p_settings JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Function to update theme preferences
CREATE OR REPLACE FUNCTION update_theme_preferences(
    p_user_id UUID,
    p_theme JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Function to get user preferences (settings + theme)
CREATE OR REPLACE FUNCTION get_user_preferences()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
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

-- ============================================
-- 5. PORTFOLIO MANAGEMENT FUNCTIONS
-- ============================================

-- Function to add portfolio item
CREATE OR REPLACE FUNCTION add_portfolio_item(
    p_content_type TEXT,
    p_title TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_link_url TEXT DEFAULT NULL,
    p_link_title TEXT DEFAULT NULL,
    p_tags TEXT[] DEFAULT '{}'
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
    
    -- Insert new item
    INSERT INTO user_portfolio (
        user_id, content_type, title, description,
        image_url, link_url, link_title, tags, display_order
    )
    VALUES (
        v_user_id, p_content_type, p_title, p_description,
        p_image_url, p_link_url, p_link_title, p_tags, v_max_order
    )
    RETURNING id INTO v_item_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'item_id', v_item_id
    );
END;
$$;

-- Function to get user portfolio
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

-- ============================================
-- 6. ENHANCED EVENT RBAC CHECK
-- ============================================

-- Function to check if user can manage an event
CREATE OR REPLACE FUNCTION can_manage_event(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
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

-- ============================================
-- 7. GRANT PERMISSIONS
-- ============================================

GRANT EXECUTE ON FUNCTION update_user_settings(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION update_theme_preferences(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_preferences() TO authenticated;
GRANT EXECUTE ON FUNCTION add_portfolio_item(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_portfolio(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION can_manage_event(UUID) TO authenticated;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Enhanced features migration completed successfully!';
END $$;
