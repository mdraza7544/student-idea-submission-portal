import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { FileUploader } from '../components/assets/FileUploader';
import { getFileTypeLabel } from '../lib/storage';
import type { Asset, Group, AssetCategory } from '../types';
import { 
  FolderOpen, 
  FileText, 
  Image, 
  Archive, 
  Download, 
  Trash2, 
  Filter, 
  Search
} from 'lucide-react';

const CATEGORY_LABELS: Record<AssetCategory, string> = {
  project_files: 'Project Files',
  documents: 'Documents',
  other: 'Other',
};

const CATEGORY_ICONS: Record<AssetCategory, React.ReactNode> = {
  project_files: <Archive className="w-4 h-4" />,
  documents: <FileText className="w-4 h-4" />,
  other: <FolderOpen className="w-4 h-4" />,
};

const FILE_TYPE_ICON_MAP: Record<string, React.ReactNode> = {
  'application/pdf': <FileText className="w-5 h-5 text-red-500" />,
  'image/png': <Image className="w-5 h-5 text-sky-500" />,
  'image/jpeg': <Image className="w-5 h-5 text-sky-500" />,
  'image/gif': <Image className="w-5 h-5 text-purple-500" />,
  'image/webp': <Image className="w-5 h-5 text-sky-500" />,
};

export const AssetsPage: React.FC = () => {
  const { user } = useAuth();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchVal, setSearchVal] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<AssetCategory | 'all'>('all');
  const [filterGroupId, setFilterGroupId] = useState<string>('all');
  const [showUploader, setShowUploader] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchAssets = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('assets')
        .select('*, uploader:profiles(*), group:groups(*)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAssets((data || []) as Asset[]);
    } catch (err) {
      console.error('Error fetching assets:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserGroups = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('group_members')
        .select('group:groups(*)')
        .eq('profile_id', user.id);

      if (error) throw error;
      const formatted = (data || [])
        .map((item: any) => item.group)
        .filter((g): g is Group => g !== null);
      setGroups(formatted);
    } catch (err) {
      console.error('Error fetching user groups:', err);
    }
  };

  useEffect(() => {
    fetchAssets();
    fetchUserGroups();
  }, [user]);

  const handleDelete = async (asset: Asset) => {
    if (!user) return;
    const confirmed = window.confirm(`Delete "${asset.name}"? This cannot be undone.`);
    if (!confirmed) return;

    try {
      setDeleting(asset.id);

      // Delete from Supabase Storage (extract path from URL)
      const url = new URL(asset.s3_url);
      const pathMatch = url.pathname.match(/\/object\/public\/assets\/(.+)/);
      if (pathMatch) {
        await supabase.storage.from('assets').remove([pathMatch[1]]);
      }

      // Delete from database
      const { error } = await supabase
        .from('assets')
        .delete()
        .eq('id', asset.id);

      if (error) throw error;
      await fetchAssets();
    } catch (err: any) {
      console.error('Error deleting asset:', err);
      alert(err.message || 'Failed to delete asset.');
    } finally {
      setDeleting(null);
    }
  };

  const getFileIcon = (mimeType: string) => {
    return FILE_TYPE_ICON_MAP[mimeType] || <FileText className="w-5 h-5 text-slate-400" />;
  };

  // Filtering pipeline
  const filteredAssets = assets.filter(asset => {
    if (filterCategory !== 'all' && asset.category !== filterCategory) return false;
    if (filterGroupId !== 'all' && (asset.group_id || 'none') !== filterGroupId) return false;
    if (searchVal && !asset.name.toLowerCase().includes(searchVal.toLowerCase())) return false;
    return true;
  });

  // Group assets by category for sectioned view
  const groupedByCategory: Record<string, Asset[]> = {};
  filteredAssets.forEach(asset => {
    const cat = asset.category;
    if (!groupedByCategory[cat]) groupedByCategory[cat] = [];
    groupedByCategory[cat].push(asset);
  });

  const categoryOrder: AssetCategory[] = ['project_files', 'documents', 'other'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 leading-tight">Project Asset Vault</h1>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">
            Upload, organize, and share project deliverables with your collaboration groups.
          </p>
        </div>
        <button
          onClick={() => setShowUploader(!showUploader)}
          className={`self-start sm:self-center h-10 px-4 flex items-center gap-1.5 text-xs font-bold rounded-lg border transition-all ${
            showUploader
              ? 'bg-slate-100 border-slate-200 text-slate-700'
              : 'btn-primary'
          }`}
        >
          {showUploader ? 'Hide Uploader' : 'Upload Files'}
        </button>
      </div>

      {/* Uploader Panel */}
      {showUploader && (
        <FileUploader groups={groups} onUploadComplete={fetchAssets} />
      )}

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search files by name..."
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            className="form-input pl-9 h-9 text-xs w-full"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value as AssetCategory | 'all')}
            className="text-[11px] h-9 px-3 border border-slate-200 rounded-lg bg-white text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-primary/20"
          >
            <option value="all">All Categories</option>
            <option value="project_files">Project Files</option>
            <option value="documents">Documents</option>
            <option value="other">Other</option>
          </select>
          {groups.length > 0 && (
            <select
              value={filterGroupId}
              onChange={(e) => setFilterGroupId(e.target.value)}
              className="text-[11px] h-9 px-3 border border-slate-200 rounded-lg bg-white text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-primary/20 max-w-[180px]"
            >
              <option value="all">All Groups</option>
              <option value="none">No Group</option>
              {groups.map(g => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Asset Gallery — Grouped by Category */}
      {loading ? (
        <div className="space-y-6">
          {[1, 2].map(i => (
            <div key={i} className="bg-white border border-border rounded-xl p-5 shadow-sm space-y-3 animate-pulse">
              <div className="w-32 h-4 bg-slate-100 rounded"></div>
              <div className="space-y-2">
                <div className="w-full h-10 bg-slate-50 rounded"></div>
                <div className="w-full h-10 bg-slate-50 rounded"></div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredAssets.length > 0 ? (
        <div className="space-y-6">
          {categoryOrder.map(cat => {
            const catAssets = groupedByCategory[cat];
            if (!catAssets || catAssets.length === 0) return null;

            return (
              <div key={cat} className="space-y-3">
                {/* Category Section Header */}
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-slate-100 rounded text-slate-500">
                    {CATEGORY_ICONS[cat]}
                  </div>
                  <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                    {CATEGORY_LABELS[cat]}
                  </h3>
                  <span className="text-[9px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold">
                    {catAssets.length}
                  </span>
                </div>

                {/* File List */}
                <div className="bg-white border border-border rounded-xl shadow-sm divide-y divide-slate-100 overflow-hidden">
                  {catAssets.map((asset) => (
                    <div key={asset.id} className="px-5 py-3.5 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
                      {/* File type icon */}
                      <div className="w-10 h-10 bg-slate-50 border border-slate-150 rounded-lg flex items-center justify-center flex-shrink-0">
                        {getFileIcon(asset.file_type)}
                      </div>

                      {/* File info */}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate">{asset.name}</h4>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted flex-wrap">
                          <span className="font-semibold uppercase text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded text-[8px]">
                            {getFileTypeLabel(asset.file_type)}
                          </span>
                          <span>·</span>
                          <span>by {asset.uploader?.full_name || 'Team member'}</span>
                          <span>·</span>
                          <span>{new Date(asset.created_at).toLocaleDateString()}</span>
                          {asset.group && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded text-[8px] border border-indigo-100">
                                {asset.group.name}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <a
                          href={asset.s3_url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg transition-colors"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        {asset.uploader_id === user?.id && (
                          <button
                            onClick={() => handleDelete(asset)}
                            disabled={deleting === asset.id}
                            className="p-1.5 border border-red-200 hover:bg-red-50 text-red-500 rounded-lg transition-colors disabled:opacity-50"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-lg mx-auto flex flex-col items-center">
          <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4">
            <FolderOpen className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No Assets Found</h3>
          <p className="text-xs text-muted max-w-sm mt-2 leading-relaxed">
            {searchVal || filterCategory !== 'all' || filterGroupId !== 'all'
              ? 'No files match your current search or filter criteria.'
              : 'No project files have been uploaded yet. Use the uploader above to share deliverables with your teams.'}
          </p>
        </div>
      )}
    </div>
  );
};
export default AssetsPage;
