-- Setup chat_media storage bucket for photo and file sharing in chat
-- Run this in Supabase SQL Editor

-- Create the chat_media bucket (if using SQL, otherwise create via Dashboard)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'chat_media',
    'chat_media',
    true,
    52428800, -- 50MB limit
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 52428800;

-- Allow authenticated users to upload chat media
CREATE POLICY "Users can upload chat media"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'chat_media' AND
    -- Path should be chat_id/user_id/filename
    (storage.foldername(name))[1] IS NOT NULL
);

-- Allow anyone to view chat media (for now - can be restricted later)
CREATE POLICY "Chat media is viewable"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'chat_media');
-- Allow users to delete their own chat media
CREATE POLICY "Users can delete their own chat media"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'chat_media' AND
    auth.uid()::text = (storage.foldername(name))[2]
);

-- Add media_url and file_name columns to messages table if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'messages' 
                   AND column_name = 'media_url') THEN
        ALTER TABLE public.messages ADD COLUMN media_url TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'messages' 
                   AND column_name = 'file_name') THEN
        ALTER TABLE public.messages ADD COLUMN file_name TEXT;
    END IF;
END $$;

SELECT 'Chat media storage setup complete!' as status;
