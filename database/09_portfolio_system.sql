-- =====================================================
-- PORTFOLIO SYSTEM SETUP
-- =====================================================
-- This file creates the portfolio table, RPC functions,
-- and STORAGE POLICIES for the portfolio bucket
-- =====================================================

-- =====================================================
-- STEP 1: CREATE PORTFOLIO STORAGE POLICIES (CRITICAL!)
-- The bucket exists but has 0 policies - need to add them
-- =====================================================

-- Allow public read access (SELECT)
INSERT INTO storage.policies (name, bucket_id, operation, definition)
SELECT 'Allow public read', 'portfolio', 'SELECT', 'true'
WHERE NOT EXISTS (
    SELECT 1 FROM storage.policies WHERE bucket_id = 'portfolio' AND operation = 'SELECT'
);

-- Allow authenticated users to upload (INSERT)
INSERT INTO storage.policies (name, bucket_id, operation, definition)
SELECT 'Allow authenticated upload', 'portfolio', 'INSERT', 
       $$(auth.role() = 'authenticated')$$
WHERE NOT EXISTS (
    SELECT 1 FROM storage.policies WHERE bucket_id = 'portfolio' AND operation = 'INSERT'
);

-- Allow users to update their own files (UPDATE)
INSERT INTO storage.policies (name, bucket_id, operation, definition)
SELECT 'Allow users to update own files', 'portfolio', 'UPDATE', 
       $$((storage.foldername(name))[1] = (auth.uid())::text)$$
WHERE NOT EXISTS (
    SELECT 1 FROM storage.policies WHERE bucket_id = 'portfolio' AND operation = 'UPDATE'
);

-- Allow users to delete their own files (DELETE)
INSERT INTO storage.policies (name, bucket_id, operation, definition)
SELECT 'Allow users to delete own files', 'portfolio', 'DELETE', 
       $$((storage.foldername(name))[1] = (auth.uid())::text)$$
WHERE NOT EXISTS (
    SELECT 1 FROM storage.policies WHERE bucket_id = 'portfolio' AND operation = 'DELETE'
);

-- =====================================================
-- STEP 2: CREATE PORTFOLIO TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.portfolio_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL CHECK (content_type IN ('image', 'link', 'project', 'post')),
    title TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    link_url TEXT,
    link_title TEXT,
    additional_images TEXT[], -- Array of image URLs
    tags TEXT[],
    views_count INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT false,
    is_visible BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_portfolio_user_id ON public.portfolio_items(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_created_at ON public.portfolio_items(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_portfolio_content_type ON public.portfolio_items(content_type);

-- Enable RLS
ALTER TABLE public.portfolio_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "Users can view public portfolio items" ON public.portfolio_items;
CREATE POLICY "Users can view public portfolio items" 
    ON public.portfolio_items FOR SELECT 
    USING (is_visible = true OR user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own portfolio items" ON public.portfolio_items;
CREATE POLICY "Users can insert own portfolio items" 
    ON public.portfolio_items FOR INSERT 
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own portfolio items" ON public.portfolio_items;
CREATE POLICY "Users can update own portfolio items" 
    ON public.portfolio_items FOR UPDATE 
    USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own portfolio items" ON public.portfolio_items;
CREATE POLICY "Users can delete own portfolio items" 
    ON public.portfolio_items FOR DELETE 
    USING (user_id = auth.uid());

-- =====================================================
-- STEP 2: CREATE RPC FUNCTIONS
-- =====================================================

-- Add portfolio item function
CREATE OR REPLACE FUNCTION public.add_portfolio_item(
    p_content_type TEXT,
    p_title TEXT,
    p_description TEXT DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_link_url TEXT DEFAULT NULL,
    p_link_title TEXT DEFAULT NULL,
    p_tags TEXT[] DEFAULT NULL,
    p_additional_images TEXT[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_item_id UUID;
BEGIN
    -- Get the authenticated user
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Validate content type
    IF p_content_type NOT IN ('image', 'link', 'project', 'post') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid content type');
    END IF;
    
    -- Insert the portfolio item
    INSERT INTO public.portfolio_items (
        user_id,
        content_type,
        title,
        description,
        image_url,
        link_url,
        link_title,
        tags,
        additional_images
    ) VALUES (
        v_user_id,
        p_content_type,
        p_title,
        p_description,
        p_image_url,
        p_link_url,
        p_link_title,
        COALESCE(p_tags, ARRAY[]::TEXT[]),
        COALESCE(p_additional_images, ARRAY[]::TEXT[])
    )
    RETURNING id INTO v_item_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'item_id', v_item_id
    );
    
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Get user portfolio function
CREATE OR REPLACE FUNCTION public.get_user_portfolio(
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Delete portfolio item function
CREATE OR REPLACE FUNCTION public.delete_portfolio_item(
    p_item_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_owner_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;
    
    -- Check ownership
    SELECT user_id INTO v_owner_id
    FROM public.portfolio_items
    WHERE id = p_item_id;
    
    IF v_owner_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Item not found');
    END IF;
    
    IF v_owner_id != v_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
    END IF;
    
    -- Delete the item
    DELETE FROM public.portfolio_items WHERE id = p_item_id;
    
    RETURN jsonb_build_object('success', true);
END;
$$;

-- =====================================================
-- STEP 3: GRANT PERMISSIONS
-- =====================================================

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.portfolio_items TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_portfolio_item TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_portfolio TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_portfolio_item TO authenticated;

-- =====================================================
-- STEP 4: STORAGE BUCKET (MANUAL)
-- =====================================================
/*
YOU MUST CREATE THE PORTFOLIO BUCKET MANUALLY:

1. Go to Supabase Dashboard → Storage → New Bucket

2. Create bucket:
   - Name: portfolio
   - Public: YES ✓
   - File size limit: 10 MB
   - Allowed MIME types: image/jpeg, image/png, image/webp

3. Add RLS Policies for 'portfolio' bucket:

   Policy 1: "Public Read"
   - Operation: SELECT
   - Policy: true

   Policy 2: "Authenticated Upload"  
   - Operation: INSERT
   - Policy: (auth.role() = 'authenticated')

   Policy 3: "Users Update Own Files"
   - Operation: UPDATE
   - Policy: (auth.uid()::text = (storage.foldername(name))[1])

   Policy 4: "Users Delete Own Files"
   - Operation: DELETE
   - Policy: (auth.uid()::text = (storage.foldername(name))[1])

*/

SELECT 'Portfolio system setup complete!' as status;
