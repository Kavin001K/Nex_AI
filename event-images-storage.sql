-- ============================================================
-- EVENT IMAGES STORAGE SETUP
-- ============================================================

-- 1. Create event-images bucket if not exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'event-images',
    'event-images',
    true,
    5242880, -- 5MB
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880;

-- 2. RLS Policies for event-images storage

-- Allow authenticated users to upload images
DROP POLICY IF EXISTS "Event organizers can upload images" ON storage.objects;
CREATE POLICY "Event organizers can upload images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'event-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow viewing all event images (public)
DROP POLICY IF EXISTS "Anyone can view event images" ON storage.objects;
CREATE POLICY "Anyone can view event images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'event-images');

-- Allow organizers to update/delete their images
DROP POLICY IF EXISTS "Event organizers can manage images" ON storage.objects;
CREATE POLICY "Event organizers can manage images"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'event-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

SELECT 'Event images storage configured successfully!' as status;
