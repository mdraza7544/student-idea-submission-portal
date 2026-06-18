import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { IdeaCard } from '../components/ideas/IdeaCard';
import type { Idea } from '../types';
import { 
  Search, 
  Tag, 
  RotateCcw, 
  ChevronDown, 
  Filter,
  Lightbulb
} from 'lucide-react';

const STATIC_TAGS = ['AI', 'Web3', 'IoT', 'Education', 'Productivity', 'Hardware', 'Campus Life', 'Mobile'];

export const GlobalFeedPage: React.FC = () => {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [page, setPage] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [totalCount, setTotalCount] = useState<number>(0);

  const ITEMS_PER_PAGE = 8;

  const fetchIdeas = async (reset = false) => {
    try {
      setLoading(true);
      const currentPage = reset ? 0 : page;
      const start = currentPage * ITEMS_PER_PAGE;
      const end = start + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)', { count: 'exact' })
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .range(start, end);

      // Apply Search Filter if any
      if (searchQuery.trim()) {
        query = query.ilike('title', `%${searchQuery.trim()}%`);
      }

      // Apply Tag Array filter if any (using Postgres array contains operator cs)
      if (selectedTag) {
        query = query.contains('tags', [selectedTag.toLowerCase()]);
      }

      const { data, error, count } = await query;

      if (error) throw error;

      const typedData = (data || []) as Idea[];

      if (reset) {
        setIdeas(typedData);
      } else {
        setIdeas((prev) => [...prev, ...typedData]);
      }

      setTotalCount(count || 0);
      setHasMore(typedData.length === ITEMS_PER_PAGE);
      if (!reset) {
        setPage((prev) => prev + 1);
      } else {
        setPage(1);
      }
    } catch (err) {
      console.error('Error fetching global feed ideas:', err);
    } finally {
      setLoading(false);
    }
  };

  // Run initial fetch and query filter binds
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchIdeas(true);
    }, 300); // 300ms query debounce

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, selectedTag]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedTag(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 leading-tight">Global Idea Feed</h1>
        <p className="text-xs text-muted mt-0.5 leading-relaxed">
          Discover, review, and collaborate on active innovative concepts published by students.
        </p>
      </div>

      {/* Filter Options Widget */}
      <div className="bg-white border border-border rounded-xl p-5 shadow-sm space-y-4">
        {/* Search & Tags Row */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search ideas by title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-input pl-10 h-10"
            />
          </div>
          <div className="flex gap-2 flex-wrap md:flex-nowrap">
            <button
              onClick={handleResetFilters}
              disabled={!searchQuery && !selectedTag}
              className="btn-secondary h-10 px-3 flex items-center justify-center gap-1.5 disabled:opacity-40"
              title="Reset Search Filters"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="text-xs hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        {/* Scrollable Categories Tag row */}
        <div className="border-t border-border pt-4">
          <div className="flex items-center gap-2 mb-2 text-xs font-bold text-slate-700">
            <Filter className="w-3.5 h-3.5 text-primary" />
            <span>Filter by Category / Tag</span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-[85px] overflow-y-auto pr-2 py-1">
            {STATIC_TAGS.map((tag) => {
              const isActive = selectedTag?.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(isActive ? null : tag)}
                  className={`inline-flex items-center gap-1 px-3 py-1 text-xs border rounded-full font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-primary text-white border-primary shadow-sm shadow-primary/20 scale-[1.02]'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  <Tag className="w-3 h-3 opacity-80" />
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Query count or active states */}
      {(searchQuery || selectedTag) && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Found <strong className="text-slate-800">{totalCount}</strong> matching ideas.
          </span>
        </div>
      )}

      {/* Idea Feed Grid */}
      {ideas.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ideas.map((idea) => (
            <IdeaCard 
              key={idea.id} 
              idea={idea} 
            />
          ))}
        </div>
      ) : (
        !loading && (
          <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-lg mx-auto flex flex-col items-center">
            <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4">
              <Lightbulb className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No Ideas Found</h3>
            <p className="text-xs text-muted max-w-sm mt-2 leading-relaxed">
              We couldn't find any ideas matching your active search filters or tag categories. Try adjusting your parameters or submit a new concept!
            </p>
            {(searchQuery || selectedTag) && (
              <button 
                onClick={handleResetFilters}
                className="btn-primary mt-5 text-xs font-semibold px-4 py-2"
              >
                Clear Search filters
              </button>
            )}
          </div>
        )
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 4].map((i) => (
            <div key={i} className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-24 h-5 bg-slate-100 rounded-full animate-pulse"></div>
                <div className="w-12 h-4 bg-slate-100 rounded-full animate-pulse"></div>
              </div>
              <div className="w-3/4 h-5 bg-slate-100 rounded animate-pulse"></div>
              <div className="space-y-2">
                <div className="w-full h-3 bg-slate-100 rounded animate-pulse"></div>
                <div className="w-2/3 h-3 bg-slate-50 rounded animate-pulse"></div>
              </div>
              <div className="flex gap-2 pt-1">
                <div className="w-12 h-4 bg-slate-100 rounded animate-pulse"></div>
                <div className="w-14 h-4 bg-slate-100 rounded animate-pulse"></div>
              </div>
              <div className="border-t border-slate-100 pt-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-100 animate-pulse"></div>
                <div className="space-y-1 flex-1">
                  <div className="w-20 h-3 bg-slate-100 rounded animate-pulse"></div>
                  <div className="w-12 h-2.5 bg-slate-50 rounded animate-pulse"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Load More Button */}
      {ideas.length > 0 && hasMore && !loading && (
        <div className="flex justify-center pt-4">
          <button
            onClick={() => fetchIdeas(false)}
            className="btn-secondary h-10 px-5 inline-flex items-center gap-1.5"
          >
            <span>Load More Submissions</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
export default GlobalFeedPage;
