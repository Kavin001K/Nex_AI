-- ============================================
-- STORAGE RLS POLICIES FOR AVATARS BUCKET
-- ============================================
-- Run this AFTER creating the 'avatars' bucket manually in Supabase Dashboard
-- 
-- Steps:
-- 1. Go to Supabase Dashboard → Storage → New Bucket
-- 2. Create bucket named 'avatars', set to PUBLIC
-- 3. Then run this SQL to add proper policies
-- ============================================

-- First, check if avatars bucket exists in storage.buckets
-- DO $$
-- BEGIN
--   IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE name = 'avatars') THEN
--     RAISE EXCEPTION 'Bucket "avatars" does not exist. Please create it manually in Dashboard first.';
--   END IF;
-- END $$;

-- Delete any existing policies for avatars bucket (to avoid conflicts)
DELETE FROM storage.objects WHERE bucket_id = 'avatars' AND false; -- placeholder, won't delete anything

-- ===========================================
-- POLICY 1: Public Read Access (SELECT)
-- Anyone can view/download avatar images
-- ===========================================
DROP POLICY IF EXISTS "Public read access for avatars" ON storage.objects;
CREATE POLICY "Public read access for avatars" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'avatars');

-- ===========================================
-- POLICY 2: Authenticated Upload (INSERT)
-- Users can upload to their own folder: {user_id}/filename
-- ===========================================
DROP POLICY IF EXISTS "Users can upload to own folder" ON storage.objects;
CREATE POLICY "Users can upload to own folder" 
ON storage.objects FOR INSERT 
WITH CHECK (
    bucket_id = 'avatars' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- ===========================================
-- POLICY 3: Authenticated Update (UPDATE)
-- Users can update files in their own folder
-- ===========================================
DROP POLICY IF EXISTS "Users can update own files" ON storage.objects;
CREATE POLICY "Users can update own files" 
ON storage.objects FOR UPDATE 
USING (
    bucket_id = 'avatars' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- ===========================================
-- POLICY 4: Authenticated Delete (DELETE)
-- Users can delete files in their own folder
-- ===========================================
DROP POLICY IF EXISTS "Users can delete own files" ON storage.objects;
CREATE POLICY "Users can delete own files" 
ON storage.objects FOR DELETE 
USING (
    bucket_id = 'avatars' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Verify policies were created
SELECT 
    policyname, 
    permissive, 
    cmd 
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%avatar%' OR policyname LIKE '%own%';

-- Success message
SELECT 'Storage policies for avatars bucket created successfully!' as status;
