-- =====================================================
-- SUPABASE STORAGE SETUP - MANUAL INSTRUCTIONS
-- =====================================================
-- Storage buckets CANNOT be created via SQL.
-- You MUST create them manually in the Supabase Dashboard.
-- =====================================================

/*
STEP 1: CREATE BUCKETS
----------------------
Go to: Supabase Dashboard → Storage → New Bucket

Create these buckets:

1. AVATARS BUCKET
   - Name: avatars
   - Public: YES ✓
   - File size limit: 5 MB
   - Allowed MIME types: image/jpeg, image/png, image/webp, image/gif

2. EVENTS BUCKET  
   - Name: events
   - Public: YES ✓
   - File size limit: 10 MB
   - Allowed MIME types: image/jpeg, image/png, image/webp, image/gif


STEP 2: ADD RLS POLICIES
------------------------
Go to: Supabase Dashboard → Storage → [bucket] → Policies

FOR "avatars" BUCKET:
=====================

Policy 1: "Allow public read access"
- Operation: SELECT
- Policy definition: true
- Or use template: "Give users access to a folder only to authenticated users" is NOT needed for public read

Policy 2: "Allow authenticated users to upload to their folder"
- Operation: INSERT
- Policy definition:
  (bucket_id = 'avatars'::text) AND 
  ((storage.foldername(name))[1] = (auth.uid())::text)

Policy 3: "Allow users to update their own files"
- Operation: UPDATE  
- Policy definition:
  (bucket_id = 'avatars'::text) AND 
  ((storage.foldername(name))[1] = (auth.uid())::text)

Policy 4: "Allow users to delete their own files"
- Operation: DELETE
- Policy definition:
  (bucket_id = 'avatars'::text) AND 
  ((storage.foldername(name))[1] = (auth.uid())::text)


FOR "events" BUCKET:
====================

Policy 1: "Allow public read access"
- Operation: SELECT
- Policy definition: true

Policy 2: "Allow authenticated users to upload"
- Operation: INSERT
- Policy definition: (auth.role() = 'authenticated')

Policy 3: "Allow users to update their own files"  
- Operation: UPDATE
- Policy definition: (auth.role() = 'authenticated')

Policy 4: "Allow users to delete their own files"
- Operation: DELETE
- Policy definition: (auth.role() = 'authenticated')


STEP 3: VERIFY SETUP
--------------------
After creating buckets and policies:

1. Test avatar upload in the app
2. Check that images appear with public URLs
3. Verify uploads go to: avatars/{user_id}/filename.jpg

*/

-- =====================================================
-- ALTERNATIVE: Use Supabase Dashboard SQL Editor
-- to add policies AFTER manually creating buckets
-- =====================================================

-- Uncomment and run ONLY after creating buckets manually:

/*
-- Policy for avatars bucket - Public read
INSERT INTO storage.policies (name, bucket_id, operation, definition)
VALUES (
  'Public Read avatars',
  'avatars',
  'SELECT',
  'true'
) ON CONFLICT DO NOTHING;

-- Policy for avatars bucket - Authenticated upload to own folder
INSERT INTO storage.policies (name, bucket_id, operation, definition)
VALUES (
  'Authenticated Upload avatars',
  'avatars',
  'INSERT',
  $$((storage.foldername(name))[1] = (auth.uid())::text)$$
) ON CONFLICT DO NOTHING;
*/

-- Success check
SELECT 'Storage setup instructions ready. Please follow manual steps above.' as status;
