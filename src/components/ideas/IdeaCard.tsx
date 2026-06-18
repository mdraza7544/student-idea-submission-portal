import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Calendar, 
  Tag, 
  Users, 
  ArrowUpRight,
  Globe
} from 'lucide-react';
import type { Idea } from '../../types';

interface IdeaCardProps {
  idea: Idea;
  showStatus?: boolean;
  onPublish?: (ideaId: string) => void;
}

export const IdeaCard: React.FC<IdeaCardProps> = ({ 
  idea, 
  showStatus = false,
  onPublish 
}) => {
  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  // Helper to color tags dynamically to prevent generic styling
  const getTagColor = (tag: string) => {
    const colors = [
      'bg-indigo-50 text-indigo-700 border-indigo-100',
      'bg-sky-50 text-sky-700 border-sky-100',
      'bg-emerald-50 text-emerald-700 border-emerald-100',
      'bg-violet-50 text-violet-700 border-violet-100',
      'bg-rose-50 text-rose-700 border-rose-100',
      'bg-amber-50 text-amber-700 border-amber-100',
    ];
    let hash = 0;
    for (let i = 0; i < tag.length; i++) {
      hash = tag.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const formattedDate = new Date(idea.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="bg-white border border-border rounded-xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden">
      {/* Upper Segment */}
      <div className="p-6 space-y-4">
        {/* Category / Status Badges */}
        <div className="flex items-center justify-between gap-2">
          {idea.group ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-600">
              <Users className="w-3.5 h-3.5" />
              <span className="max-w-[140px] truncate">{idea.group.name}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50/50 border border-indigo-100 text-indigo-600">
              <Globe className="w-3.5 h-3.5" />
              <span>Independent Project</span>
            </div>
          )}

          {showStatus && (
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
              idea.status === 'published' 
                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                : 'bg-amber-50 text-amber-700 border-amber-100'
            }`}>
              {idea.status}
            </span>
          )}
        </div>

        {/* Title */}
        <Link to={`/ideas/${idea.id}`} className="group block">
          <h3 className="text-base font-bold text-slate-900 group-hover:text-primary transition-colors leading-snug line-clamp-1">
            {idea.title}
          </h3>
        </Link>

        {/* Description Snippet */}
        <p className="text-xs text-muted leading-relaxed line-clamp-2">
          {idea.description}
        </p>

        {/* Tags */}
        {idea.tags && idea.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {idea.tags.map((tag) => (
              <span 
                key={tag}
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 border rounded text-[10px] font-semibold tracking-wide ${getTagColor(tag)}`}
              >
                <Tag className="w-2.5 h-2.5 opacity-70" />
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer Segment */}
      <div className="px-6 py-4 bg-slate-50 border-t border-border flex items-center justify-between gap-4">
        {/* Author Bubble */}
        <div className="flex items-center gap-2.5 min-w-0">
          {idea.author?.avatar_url ? (
            <img 
              src={idea.author.avatar_url} 
              alt={idea.author.full_name || 'Author'} 
              className="w-8 h-8 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-xs flex-shrink-0 border border-slate-300">
              {getInitials(idea.author?.full_name || idea.author?.username || null)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-800 truncate">
              {idea.author?.full_name || idea.author?.username || 'Student Member'}
            </p>
            <div className="flex items-center gap-1 text-[10px] text-muted">
              <Calendar className="w-3 h-3" />
              <span>{formattedDate}</span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {idea.status === 'draft' && onPublish && (
            <button
              onClick={() => onPublish(idea.id)}
              className="px-2.5 py-1 text-[10px] font-bold bg-emerald-600 text-white rounded hover:bg-emerald-700 active:scale-[0.98] transition-all"
            >
              Publish
            </button>
          )}
          <Link 
            to={`/ideas/${idea.id}`}
            className="p-1.5 border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-primary rounded-lg transition-colors"
            title="Read full idea details"
          >
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
export default React.memo(IdeaCard);
