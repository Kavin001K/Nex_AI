-- Drop the function first to resolve "cannot remove parameter defaults" error
DROP FUNCTION IF EXISTS add_portfolio_item(text, text, text, text, text, text, text[], text[]);

-- Ensure columns exist
ALTER TABLE public.portfolio_projects ADD COLUMN IF NOT EXISTS content_type TEXT;
ALTER TABLE public.portfolio_projects ADD COLUMN IF NOT EXISTS link_title TEXT;
ALTER TABLE public.portfolio_projects ADD COLUMN IF NOT EXISTS additional_images TEXT[];

-- Recreate the function
CREATE OR REPLACE FUNCTION add_portfolio_item(
    p_content_type TEXT,
    p_title TEXT,
    p_description TEXT,
    p_image_url TEXT,
    p_link_url TEXT,
    p_link_title TEXT,
    p_tags TEXT[],
    p_additional_images TEXT[]
) RETURNS JSON AS $$
DECLARE
    v_new_id UUID;
BEGIN
    INSERT INTO public.portfolio_projects (
        user_id, title, description, image_url, link, link_title, tags, additional_images, content_type
    )
    VALUES (
        auth.uid(), p_title, p_description, p_image_url, p_link_url, p_link_title, p_tags, p_additional_images, p_content_type
    )
    RETURNING id INTO v_new_id;

    RETURN json_build_object('success', true, 'id', v_new_id);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
