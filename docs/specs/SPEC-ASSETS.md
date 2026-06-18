# Specification: Assets and Storage

## Overview
Phase 4 implements a native file management and storage system using Supabase Storage. It allows authenticated members to upload project files, images, and documents, securely categorizing them and optionally linking them to specific collaborative groups.

## Features
- **Drag and Drop Uploader**: Users can drag files into a drop zone or use a native file picker.
- **Upload Queueing**: Multiple files can be queued for upload. Categories and group associations can be chosen *before* executing the upload.
- **MIME & Size Validation**: Enforces a strict 10 MB size limit and a whitelist of accepted extensions (PDF, DOC, XLS, PPT, images, text, and common archives).
- **Asset Grouping**: Displays assets automatically grouped into three core categories: `Project Files`, `Documents`, and `Other`.
- **Search & Filtering**: Search assets by name. Filter assets by category or associated group.
- **Access Control**: Users can only upload and delete files under their own profile. Downloads use secure Supabase URLs.

## Technical Implementation
- **Storage Helper (`src/lib/storage.ts`)**: Encapsulates `supabase.storage` methods (upload, getPublicUrl, remove) and provides mapping dictionaries for friendly file size and icon lookups.
- **Uploader Component (`src/components/assets/FileUploader.tsx`)**: Controls local state for a staged list of `QueuedFile` objects tracking independent upload progress and errors.
- **Vault Interface (`src/pages/AssetsPage.tsx`)**: Uses real-time queries from `assets` grouped by `categories` and provides visual feedback using Lucide file-type specific icons.
- **Dashboard Widget**: Summarizes the latest 4 global asset uploads on the main `DashboardPage` layout.

## Database Schema Highlights
```sql
CREATE TABLE public.assets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  s3_url TEXT NOT NULL,
  file_type TEXT NOT NULL,
  uploader_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('project_files', 'documents', 'other')) DEFAULT 'other',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);
```

## Security
Uploads use strict `rls` (Row Level Security). The private `assets` bucket enforces that only logged-in students can view or add assets. The `category` check constraint prevents arbitrary metadata injection.
