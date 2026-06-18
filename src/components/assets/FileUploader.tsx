import React, { useState, useRef, useCallback } from 'react';
import { uploadFile, formatFileSize, getFileTypeLabel, suggestCategory, ALLOWED_MIME_TYPES } from '../../lib/storage';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import type { Group, AssetCategory } from '../../types';
import { 
  Upload, 
  X, 
  Check, 
  AlertCircle,
  Loader2
} from 'lucide-react';

interface FileUploaderProps {
  groups: Group[];
  defaultGroupId?: string;
  onUploadComplete: () => void;
}

interface QueuedFile {
  file: File;
  category: AssetCategory;
  groupId: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  errorMsg?: string;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ groups, defaultGroupId, onUploadComplete }) => {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);

  const addFiles = useCallback((files: FileList | File[]) => {
    const newItems: QueuedFile[] = Array.from(files).map((file) => ({
      file,
      category: suggestCategory(file.type),
      groupId: defaultGroupId || '',
      status: 'pending' as const,
    }));
    setQueue((prev) => [...prev, ...newItems]);
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
      e.target.value = ''; // Reset so the same file can be re-selected
    }
  };

  const removeFromQueue = (index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQueueItem = (index: number, updates: Partial<QueuedFile>) => {
    setQueue((prev) => prev.map((item, i) => i === index ? { ...item, ...updates } : item));
  };

  const handleUploadAll = async () => {
    if (!user) return;
    setUploading(true);

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (item.status !== 'pending') continue;

      updateQueueItem(i, { status: 'uploading' });

      try {
        const result = await uploadFile(item.file, user.id);

        // Insert asset record into database
        const { error: dbError } = await supabase
          .from('assets')
          .insert({
            name: item.file.name,
            s3_url: result.url,
            file_type: item.file.type,
            uploader_id: user.id,
            group_id: item.groupId || null,
            category: item.category,
          });

        if (dbError) throw new Error(dbError.message);

        updateQueueItem(i, { status: 'done' });
      } catch (err: any) {
        updateQueueItem(i, { status: 'error', errorMsg: err.message || 'Upload failed' });
      }
    }

    setUploading(false);
    onUploadComplete();
  };

  const pendingCount = queue.filter(q => q.status === 'pending').length;
  const hasItems = queue.length > 0;

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleBrowseClick}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
          isDragOver
            ? 'border-primary bg-indigo-50/50 scale-[1.01]'
            : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ALLOWED_MIME_TYPES.join(',')}
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-2">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
            isDragOver ? 'bg-indigo-100 text-primary' : 'bg-slate-100 text-slate-400'
          }`}>
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-700">
              {isDragOver ? 'Release to add files' : 'Drag files here or click to browse'}
            </p>
            <p className="text-[10px] text-muted mt-1">
              Max 10 MB per file · PDF, DOC, XLS, PPT, images, text, archives
            </p>
          </div>
        </div>
      </div>

      {/* File Queue */}
      {hasItems && (
        <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-border flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider">
              Upload Queue ({queue.length} file{queue.length !== 1 ? 's' : ''})
            </span>
            {pendingCount > 0 && (
              <button
                onClick={handleUploadAll}
                disabled={uploading}
                className="btn-primary text-[10px] py-1.5 px-3.5 font-bold flex items-center gap-1 disabled:opacity-55"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3 h-3" />
                    <span>Upload All ({pendingCount})</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {queue.map((item, idx) => (
              <div key={idx} className="px-4 py-3 flex items-center gap-3">
                {/* File Type Icon */}
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-[9px] font-extrabold flex-shrink-0 border uppercase ${
                  item.status === 'done'
                    ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                    : item.status === 'error'
                    ? 'bg-red-50 text-red-500 border-red-100'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}>
                  {item.status === 'done' ? (
                    <Check className="w-4 h-4" />
                  ) : item.status === 'error' ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : item.status === 'uploading' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    getFileTypeLabel(item.file.type)
                  )}
                </div>

                {/* File details */}
                <div className="flex-1 min-w-0">
                  <h4 className="text-[11px] font-bold text-slate-900 truncate">{item.file.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[9px] text-muted">{formatFileSize(item.file.size)}</span>
                    {item.status === 'error' && (
                      <span className="text-[9px] text-red-500 font-semibold truncate">{item.errorMsg}</span>
                    )}
                    {item.status === 'done' && (
                      <span className="text-[9px] text-emerald-600 font-bold">Uploaded ✓</span>
                    )}
                  </div>
                </div>

                {/* Category selector */}
                {item.status === 'pending' && (
                  <select
                    value={item.category}
                    onChange={(e) => updateQueueItem(idx, { category: e.target.value as AssetCategory })}
                    className="text-[10px] h-7 px-2 border border-slate-200 rounded bg-white text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-primary/20"
                  >
                    <option value="project_files">Project Files</option>
                    <option value="documents">Documents</option>
                    <option value="other">Other</option>
                  </select>
                )}

                {/* Group selector */}
                {item.status === 'pending' && groups.length > 0 && (
                  <select
                    value={item.groupId}
                    onChange={(e) => updateQueueItem(idx, { groupId: e.target.value })}
                    className="text-[10px] h-7 px-2 border border-slate-200 rounded bg-white text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-primary/20 max-w-[120px]"
                  >
                    <option value="">No Group</option>
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                )}

                {/* Remove button */}
                {(item.status === 'pending' || item.status === 'error') && (
                  <button
                    onClick={() => removeFromQueue(idx)}
                    className="p-1 hover:bg-slate-100 text-slate-400 hover:text-red-500 rounded transition-colors flex-shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
