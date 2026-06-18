import { supabase } from './supabase';

const BUCKET_NAME = 'assets';

// MIME whitelist for allowed file types
export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'text/markdown',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/zip',
  'application/x-7z-compressed',
  'application/x-rar-compressed',
];

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

/**
 * Upload a file to Supabase Storage.
 * Returns the public URL of the uploaded file.
 */
export const uploadFile = async (
  file: File,
  userId: string
): Promise<{ url: string; path: string }> => {
  // Validate MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error(`File type "${file.type}" is not allowed. Supported: PDF, DOC, XLS, PPT, images, text, and archives.`);
  }

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File exceeds the 10 MB limit. Current size: ${(file.size / 1024 / 1024).toFixed(1)} MB.`);
  }

  // Generate a unique path: uploads/{userId}/{timestamp}-{filename}
  const timestamp = Date.now();
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `uploads/${userId}/${timestamp}-${safeFileName}`;

  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  // Get the public URL
  const { data: urlData } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(filePath);

  return {
    url: urlData.publicUrl,
    path: filePath,
  };
};

/**
 * Delete a file from Supabase Storage by its path.
 */
export const deleteFile = async (filePath: string): Promise<void> => {
  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .remove([filePath]);

  if (error) {
    throw new Error(`Delete failed: ${error.message}`);
  }
};

/**
 * Get a human-readable file size string.
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
};

/**
 * Map a MIME type to a human-friendly label.
 */
export const getFileTypeLabel = (mimeType: string): string => {
  const map: Record<string, string> = {
    'application/pdf': 'PDF',
    'application/msword': 'DOC',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'application/vnd.ms-excel': 'XLS',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'application/vnd.ms-powerpoint': 'PPT',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
    'text/plain': 'TXT',
    'text/csv': 'CSV',
    'text/markdown': 'MD',
    'image/png': 'PNG',
    'image/jpeg': 'JPEG',
    'image/gif': 'GIF',
    'image/webp': 'WEBP',
    'image/svg+xml': 'SVG',
    'application/zip': 'ZIP',
    'application/x-7z-compressed': '7Z',
    'application/x-rar-compressed': 'RAR',
  };
  return map[mimeType] || 'FILE';
};

/**
 * Map a MIME type to a category suggestion.
 */
export const suggestCategory = (mimeType: string): 'project_files' | 'documents' | 'other' => {
  if (mimeType.startsWith('image/') || mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z')) {
    return 'project_files';
  }
  if (mimeType.includes('pdf') || mimeType.includes('word') || mimeType.includes('excel') || mimeType.includes('powerpoint') || mimeType.startsWith('text/')) {
    return 'documents';
  }
  return 'other';
};
