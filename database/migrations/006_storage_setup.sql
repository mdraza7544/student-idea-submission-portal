-- =====================================================================
-- MIGRATION 006: STORAGE BUCKET & SECURITY POLICIES
-- =====================================================================

-- 1. Create the 'assets' storage bucket if it doesn't already exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('assets', 'assets', true)
ON CONFLICT (id) DO NOTHING;


-- 2. Clean up any existing policies on storage.objects for the 'assets' bucket
DROP POLICY IF EXISTS "Allow public select access on assets bucket" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to delete own uploads" ON storage.objects;

-- 3. Policy: Allow any authenticated user to view/read objects in the assets bucket
CREATE POLICY "Allow public select access on assets bucket"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'assets');

-- 4. Policy: Allow authenticated users to upload files ONLY to their own directory: uploads/{user_id}/...
CREATE POLICY "Allow authenticated uploads to own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'assets'
  AND (storage.foldername(name))[1] = 'uploads'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

-- 5. Policy: Allow authenticated users to delete files ONLY from their own directory: uploads/{user_id}/...
CREATE POLICY "Allow users to delete own uploads"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'assets'
  AND (storage.foldername(name))[1] = 'uploads'
  AND (storage.foldername(name))[2] = auth.uid()::text
);
