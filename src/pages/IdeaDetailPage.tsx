import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { 
  Calendar, 
  Tag, 
  Users, 
  Trash2, 
  Edit3, 
  ArrowLeft, 
  Globe, 
  Save, 
  X
} from 'lucide-react';
import type { Idea } from '../types';

export const IdeaDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [idea, setIdea] = useState<Idea | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Inline Edit states
  const [editMode, setEditMode] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const fetchIdeaDetails = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setErrorMsg(null);

      const { data, error } = await supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)')
        .eq('id', id)
        .single();

      if (error) throw error;
      
      const typedIdea = data as Idea;
      setIdea(typedIdea);
      
      // Populate edit fields
      setEditTitle(typedIdea.title);
      setEditDescription(typedIdea.description);
      setEditContent(typedIdea.content);
      setEditTags(typedIdea.tags || []);
    } catch (err: any) {
      console.error('Error fetching idea details:', err);
      setErrorMsg(err.message || 'Idea not found or connection failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIdeaDetails();
  }, [id]);

  const handleDeleteIdea = async () => {
    if (!idea || !user || user.id !== idea.author_id) return;
    
    const confirmDelete = window.confirm('Are you sure you want to permanently delete this idea? This action cannot be undone.');
    if (!confirmDelete) return;

    try {
      setLoading(true);
      const { error } = await supabase
        .from('ideas')
        .delete()
        .eq('id', idea.id);

      if (error) throw error;
      navigate('/my-ideas');
    } catch (err: any) {
      console.error('Error deleting idea:', err);
      alert(err.message || 'Failed to delete the idea.');
      setLoading(false);
    }
  };

  // Handle dynamic tag entry inside editor
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleanTag = tagInput.trim().toLowerCase().replace(/[^a-zA-Z0-9]/g, '');
      if (cleanTag && !editTags.includes(cleanTag)) {
        if (editTags.length >= 6) {
          alert('Maximum 6 tags allowed.');
          return;
        }
        setEditTags([...editTags, cleanTag]);
        setTagInput('');
      }
    }
  };

  const handleRemoveTag = (indexToRemove: number) => {
    setEditTags(editTags.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSaveChanges = async () => {
    if (!idea || !user || user.id !== idea.author_id) return;
    
    if (editTitle.trim().length < 5) {
      alert('Title must be at least 5 characters long.');
      return;
    }
    if (editDescription.trim().length < 10) {
      alert('Summary must be at least 10 characters long.');
      return;
    }
    if (editContent.trim().length < 20) {
      alert('Content must be at least 20 characters long.');
      return;
    }

    try {
      setSaving(true);
      const { error } = await supabase
        .from('ideas')
        .update({
          title: editTitle.trim(),
          description: editDescription.trim(),
          content: editContent.trim(),
          tags: editTags,
        })
        .eq('id', idea.id);

      if (error) throw error;
      
      setEditMode(false);
      await fetchIdeaDetails();
    } catch (err: any) {
      console.error('Error saving edits:', err);
      alert(err.message || 'Failed to update changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!idea || !user || user.id !== idea.author_id) return;
    try {
      setSaving(true);
      const nextStatus = idea.status === 'published' ? 'draft' : 'published';
      const { error } = await supabase
        .from('ideas')
        .update({ status: nextStatus })
        .eq('id', idea.id);

      if (error) throw error;
      await fetchIdeaDetails();
    } catch (err: any) {
      console.error('Error toggling status:', err);
      alert(err.message || 'Failed to change publication state.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !editMode) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="w-20 h-8 bg-slate-100 rounded-md animate-pulse"></div>
        <div className="bg-white border border-border rounded-xl p-8 space-y-4 animate-pulse">
          <div className="w-1/3 h-5 bg-slate-100 rounded"></div>
          <div className="w-3/4 h-8 bg-slate-100 rounded"></div>
          <div className="w-full h-4 bg-slate-50 rounded"></div>
          <div className="w-full h-4 bg-slate-50 rounded"></div>
          <div className="pt-8 w-24 h-8 bg-slate-100 rounded-full"></div>
        </div>
      </div>
    );
  }

  if (errorMsg || !idea) {
    return (
      <div className="bg-white border border-border rounded-xl p-12 text-center max-w-lg mx-auto shadow-sm">
        <h3 className="text-base font-bold text-slate-900">Idea Not Found</h3>
        <p className="text-xs text-muted mt-2">{errorMsg || 'This idea does not exist or has been deleted.'}</p>
        <button onClick={() => navigate('/feed')} className="btn-primary mt-6 text-xs px-4 py-2">
          Back to Global Feed
        </button>
      </div>
    );
  }

  const isAuthor = user?.id === idea.author_id;
  const formattedDate = new Date(idea.created_at).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back navigation */}
      <div className="flex items-center justify-between">
        <button 
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-primary font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {isAuthor && !editMode && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleTogglePublish}
              disabled={saving}
              className={`px-3 py-1.5 border rounded-lg text-xs font-bold transition-all ${
                idea.status === 'published'
                  ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              {idea.status === 'published' ? 'Revert to Draft' : 'Publish Idea'}
            </button>
            <button
              onClick={() => setEditMode(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-primary rounded-lg text-xs font-bold transition-all"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              onClick={handleDeleteIdea}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 border border-red-100 text-red-600 rounded-lg text-xs font-bold transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Container */}
      <div className="bg-white border border-border rounded-xl p-6 md:p-8 shadow-sm">
        {editMode ? (
          /* Editor Layout */
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="text-base font-bold text-slate-900">Editing Concept</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setEditMode(false)}
                  className="btn-secondary h-9 px-3 text-xs flex items-center gap-1"
                  disabled={saving}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  onClick={handleSaveChanges}
                  className="btn-primary h-9 px-4 text-xs flex items-center gap-1"
                  disabled={saving}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </div>

            {/* Edit Title */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="form-input h-10"
              />
            </div>

            {/* Edit Description Summary */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">Card Summary</label>
              <input
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="form-input h-10"
              />
            </div>

            {/* Edit Tags Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">Hashtags (Max 6)</label>
              <input
                type="text"
                placeholder="Type tag and press Enter..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                className="form-input h-10"
              />
              {editTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {editTags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-full text-xs font-bold"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(idx)}
                        className="text-indigo-500 hover:text-indigo-700"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Edit Content */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">Proposal Content</label>
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={10}
                className="form-input py-3 min-h-[220px] leading-relaxed resize-y"
              ></textarea>
            </div>
          </div>
        ) : (
          /* Showcase Layout */
          <div className="space-y-6">
            {/* Header Metadata */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                {idea.group ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-600">
                    <Users className="w-3.5 h-3.5" />
                    <span>Linked to Group: <strong>{idea.group.name}</strong></span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 border border-indigo-100 text-indigo-600">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Independent Student Concept</span>
                  </div>
                )}
                
                {isAuthor && (
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    idea.status === 'published' 
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                      : 'bg-amber-50 text-amber-700 border-amber-100'
                  }`}>
                    {idea.status}
                  </span>
                )}
              </div>

              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {idea.title}
              </h1>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-b border-slate-100 pb-5">
                {/* Author Card Info */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 border border-slate-300 flex items-center justify-center font-bold text-sm">
                    {idea.author?.full_name ? idea.author.full_name[0].toUpperCase() : 'U'}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-800">
                      {idea.author?.full_name || idea.author?.username || 'Student Member'}
                    </h3>
                    <p className="text-[10px] text-muted capitalize">
                      {idea.author?.role || 'member'}
                    </p>
                  </div>
                </div>

                {/* Calendar Date Card */}
                <div className="flex items-center gap-2 text-xs text-muted self-start sm:self-center">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>Published on {formattedDate}</span>
                </div>
              </div>
            </div>

            {/* Summary Snippet box */}
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg text-xs leading-relaxed text-slate-600 italic">
              <strong>Summary Overview:</strong> {idea.description}
            </div>

            {/* Core HTML/Markdown Body Content */}
            <div className="space-y-4 pt-2">
              <h2 className="text-sm font-bold text-slate-800 border-l-2 border-primary pl-2 uppercase tracking-wide">Detailed Proposal</h2>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-sans">
                {idea.content}
              </p>
            </div>

            {/* Footer Tags */}
            {idea.tags && idea.tags.length > 0 && (
              <div className="border-t border-slate-100 pt-6">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Category Tags</h4>
                <div className="flex flex-wrap gap-1.5">
                  {idea.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-full text-xs font-semibold"
                    >
                      <Tag className="w-3.5 h-3.5 opacity-70" />
                      <span>{tag}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
export default IdeaDetailPage;
