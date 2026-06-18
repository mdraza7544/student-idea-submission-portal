import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { IdeaCard } from '../components/ideas/IdeaCard';
import type { Idea } from '../types';
import { 
  FileText, 
  Plus, 
  Globe
} from 'lucide-react';

export const MyIdeasPage: React.FC = () => {
  const { user } = useAuth();

  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'published' | 'draft'>('published');

  const fetchMyIdeas = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)')
        .eq('author_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setIdeas((data || []) as Idea[]);
    } catch (err) {
      console.error('Error fetching student ideas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyIdeas();
  }, [user]);

  const handleInstantPublish = async (ideaId: string) => {
    try {
      const { error } = await supabase
        .from('ideas')
        .update({ status: 'published' })
        .eq('id', ideaId);

      if (error) throw error;
      
      // Refresh user's dashboard data
      await fetchMyIdeas();
    } catch (err: any) {
      console.error('Error publishing idea:', err);
      alert(err.message || 'Failed to publish the idea.');
    }
  };

  const publishedIdeas = ideas.filter(idea => idea.status === 'published');
  const draftIdeas = ideas.filter(idea => idea.status === 'draft');
  const activeIdeas = activeTab === 'published' ? publishedIdeas : draftIdeas;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 leading-tight">My Idea Portfolio</h1>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">
            Manage your concept drafts, edit active proposals, or publish your research.
          </p>
        </div>
        <Link
          to="/submit-idea"
          className="btn-primary self-start sm:self-center h-10 px-4 flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>New Concept</span>
        </Link>
      </div>

      {/* Tab Switcher Headers */}
      <div className="border-b border-border flex items-center gap-6">
        <button
          onClick={() => setActiveTab('published')}
          className={`pb-3 text-sm font-semibold relative transition-colors ${
            activeTab === 'published' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4" />
            <span>Published Concepts</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {publishedIdeas.length}
            </span>
          </div>
        </button>
        <button
          onClick={() => setActiveTab('draft')}
          className={`pb-3 text-sm font-semibold relative transition-colors ${
            activeTab === 'draft' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            <span>My Drafts</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {draftIdeas.length}
            </span>
          </div>
        </button>
      </div>

      {/* Main Grid display */}
      {activeIdeas.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {activeIdeas.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              showStatus={true}
              onPublish={activeTab === 'draft' ? handleInstantPublish : undefined}
            />
          ))}
        </div>
      ) : (
        !loading && (
          <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-lg mx-auto flex flex-col items-center">
            <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4">
              {activeTab === 'published' ? <Globe className="w-8 h-8" /> : <FileText className="w-8 h-8" />}
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {activeTab === 'published' ? 'No Published Ideas' : 'No Drafts Saved'}
            </h3>
            <p className="text-xs text-muted max-w-sm mt-2 leading-relaxed">
              {activeTab === 'published' 
                ? "You haven't published any concepts to the global feed yet. Complete your drafts or compose a new project!" 
                : "You don't have any idea proposals saved as drafts at the moment."}
            </p>
            <Link
              to="/submit-idea"
              className="btn-primary mt-6 text-xs font-semibold px-5 py-2.5 inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Draft a New Concept</span>
            </Link>
          </div>
        )
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <div key={i} className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="w-24 h-5 bg-slate-100 rounded-full"></div>
                <div className="w-12 h-4 bg-slate-100 rounded-full"></div>
              </div>
              <div className="w-3/4 h-5 bg-slate-100 rounded"></div>
              <div className="space-y-2">
                <div className="w-full h-3 bg-slate-100 rounded"></div>
                <div className="w-2/3 h-3 bg-slate-50 rounded"></div>
              </div>
              <div className="border-t border-slate-100 pt-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-100"></div>
                <div className="space-y-1 flex-1">
                  <div className="w-20 h-3 bg-slate-100 rounded"></div>
                  <div className="w-12 h-2.5 bg-slate-50 rounded"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default MyIdeasPage;
