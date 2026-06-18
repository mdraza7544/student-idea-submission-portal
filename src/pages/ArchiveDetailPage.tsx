import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Trophy, Building2, Users, Calendar, Lightbulb,
  FolderOpen, Clock, Share2, CheckCircle2, MessageSquare, Shield
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getSharedProjectDetail, getArchivedMessages } from '../services/archive.service';
import type { SharedProject, GroupMember, Idea, Asset, ArchivedMessage } from '../types';

export const ArchiveDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();

  const [project, setProject] = useState<SharedProject | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [archivedMessages, setArchivedMessages] = useState<ArchivedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'ideas' | 'assets' | 'messages'>('overview');

  useEffect(() => {
    const fetchDetail = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const detail = await getSharedProjectDetail(id);
        setProject(detail.project);
        setMembers(detail.members);
        setIdeas(detail.ideas);
        setAssets(detail.assets);

        // Only super admin can see archived messages
        if (isSuperAdmin) {
          const msgs = await getArchivedMessages(id);
          setArchivedMessages(msgs);
        }
      } catch (err) {
        console.error('Error fetching archive detail:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [id, isSuperAdmin]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="w-20 h-8 bg-slate-100 rounded animate-pulse"></div>
        <div className="bg-white border border-border rounded-xl p-8 space-y-4 animate-pulse">
          <div className="w-1/4 h-5 bg-slate-100 rounded"></div>
          <div className="w-1/2 h-8 bg-slate-100 rounded"></div>
          <div className="w-full h-4 bg-slate-50 rounded"></div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white border border-border rounded-xl p-12 text-center max-w-lg mx-auto shadow-sm">
        <h3 className="text-base font-bold text-slate-900">Project Not Found</h3>
        <button onClick={() => navigate('/archive')} className="btn-primary mt-6 text-xs">Back to Archive</button>
      </div>
    );
  }

  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
  };

  // Timeline milestones
  const timelineSteps = [
    { label: 'Project Created', date: project.group?.created_at, icon: Clock, done: true },
    { label: 'Completed', date: project.completed_at, icon: CheckCircle2, done: true },
    { label: 'Shared University-Wide', date: project.shared_at, icon: Share2, done: true },
  ];

  const tabItems = [
    { id: 'overview' as const, label: 'Overview', icon: <Trophy className="w-4 h-4" /> },
    { id: 'ideas' as const, label: `Ideas (${ideas.length})`, icon: <Lightbulb className="w-4 h-4" /> },
    { id: 'assets' as const, label: `Assets (${assets.length})`, icon: <FolderOpen className="w-4 h-4" /> },
    ...(isSuperAdmin ? [{ id: 'messages' as const, label: `Messages (${archivedMessages.length})`, icon: <MessageSquare className="w-4 h-4" /> }] : []),
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Back */}
      <button onClick={() => navigate('/archive')} className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-primary font-semibold transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Archive
      </button>

      {/* Header Card */}
      <div className="bg-white border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="h-2 bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400"></div>
        <div className="p-6 md:p-8 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-50 border border-purple-100 text-purple-700">
              <Trophy className="w-3 h-3" /> Shared Project
            </span>
            {project.department && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-50 border border-slate-200 text-slate-600">
                <Building2 className="w-3 h-3" /> {project.department.code}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{project.title}</h1>
          {project.summary && <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">{project.summary}</p>}

          <div className="flex items-center gap-4 text-[10px] text-muted border-t border-slate-100 pt-4">
            <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {members.length} Members</span>
            <span className="flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5" /> {ideas.length} Ideas</span>
            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Shared {new Date(project.shared_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* Project Timeline */}
      <div className="bg-white border border-border rounded-xl p-6 shadow-sm">
        <h2 className="text-sm font-bold text-slate-800 mb-4">Project Timeline</h2>
        <div className="flex items-center justify-between relative">
          <div className="absolute top-4 left-0 right-0 h-0.5 bg-slate-200 z-0"></div>
          <div className="absolute top-4 left-0 right-0 h-0.5 bg-emerald-400 z-[1]"></div>
          {timelineSteps.map((step, i) => (
            <div key={i} className="relative z-10 flex flex-col items-center text-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                step.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'
              }`}>
                <step.icon className="w-4 h-4" />
              </div>
              <p className="text-[10px] font-semibold text-slate-700 mt-2">{step.label}</p>
              {step.date && <p className="text-[10px] text-muted">{new Date(step.date).toLocaleDateString()}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Tab Nav */}
      <div className="border-b border-border flex items-center gap-6 overflow-x-auto">
        {tabItems.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap relative transition-colors ${
              activeTab === tab.id ? 'text-primary border-b-2 border-primary' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-border bg-slate-50">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-500" /> Team Members
            </h2>
          </div>
          <div className="divide-y divide-border">
            {members.map(m => (
              <div key={m.profile_id} className="flex items-start justify-between px-6 py-4 hover:bg-slate-50 transition-colors">
                <div className="flex items-start gap-3">
                  {m.profile?.avatar_url ? (
                    <img src={m.profile.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover mt-0.5" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs mt-0.5 flex-shrink-0">
                      {getInitials(m.profile?.first_name ? `${m.profile.first_name} ${m.profile.last_name || ''}` : (m.profile?.full_name || null))}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {m.profile?.first_name 
                        ? `${m.profile.first_name} ${m.profile.middle_name ? m.profile.middle_name + ' ' : ''}${m.profile.last_name || ''}`
                        : (m.profile?.full_name || 'Member')}
                    </p>
                    <p className="text-xs text-muted">@{m.profile?.username}</p>
                    {m.profile?.usn && (
                      <div className="mt-1.5 text-[11px] text-slate-600 space-y-0.5 bg-slate-50 border border-slate-100 rounded-lg p-2 max-w-md">
                        <div><span className="font-semibold text-slate-700">USN:</span> <span className="font-mono text-primary font-bold">{m.profile.usn}</span> | <span className="font-semibold text-slate-700">Sem:</span> {m.profile.semester || 'N/A'}</div>
                        <div><span className="font-semibold text-slate-700">Batch:</span> {m.profile.batch || 'N/A'} ({m.profile.course_year || 'N/A'})</div>
                        <div><span className="font-semibold text-slate-700">Phone:</span> {m.profile.mobile_number || 'N/A'}</div>
                        <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-100 mt-1">{m.profile.college_name || 'Sir MVIT'}</div>
                      </div>
                    )}
                  </div>
                </div>
                <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${
                  m.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {m.role === 'admin' ? 'Team Lead' : 'Member'}
                </span>
              </div>
            ))}
            {members.length === 0 && (
              <div className="p-8 text-center text-muted text-sm">No team members found.</div>
            )}
          </div>
        </div>
      )}

      {/* Ideas Tab */}
      {activeTab === 'ideas' && (
        <div className="space-y-4">
          {ideas.length === 0 ? (
            <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm">
              <Lightbulb className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-muted">No ideas linked to this project.</p>
            </div>
          ) : (
            ideas.map(idea => (
              <div key={idea.id} className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${
                    idea.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'
                  }`}>{idea.status}</span>
                  <h3 className="font-bold text-slate-900">{idea.title}</h3>
                </div>
                <p className="text-xs text-muted leading-relaxed">{idea.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {idea.tags?.map(tag => (
                    <span key={tag} className="px-2 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-600 rounded-full">#{tag}</span>
                  ))}
                </div>
                <p className="text-[10px] text-muted pt-2">By {idea.author?.full_name || 'Unknown'} · {new Date(idea.created_at).toLocaleDateString()}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Assets Tab */}
      {activeTab === 'assets' && (
        <div className="space-y-3">
          {assets.length === 0 ? (
            <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm">
              <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-muted">No assets linked to this project.</p>
            </div>
          ) : (
            assets.map(asset => (
              <div key={asset.id} className="bg-white border border-border rounded-xl p-4 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center">
                    <FolderOpen className="w-5 h-5 text-sky-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{asset.name}</p>
                    <p className="text-[10px] text-muted">{asset.file_type} · {asset.category?.replace('_', ' ')} · by {asset.uploader?.full_name || 'Unknown'}</p>
                  </div>
                </div>
                <a href={asset.s3_url} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs px-3 py-1.5">
                  Download
                </a>
              </div>
            ))
          )}
        </div>
      )}

      {/* Messages Tab (Super Admin Only) */}
      {activeTab === 'messages' && isSuperAdmin && (
        <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-border bg-slate-50">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Shield className="w-4 h-4 text-red-500" /> Archived Messages (Audit View)
            </h2>
            <p className="text-[10px] text-muted mt-1">These are immutable copies of group communications archived at project completion.</p>
          </div>
          {archivedMessages.length === 0 ? (
            <div className="p-8 text-center text-muted text-sm">No archived messages for this project.</div>
          ) : (
            <div className="max-h-[500px] overflow-y-auto divide-y divide-slate-100">
              {archivedMessages.map(msg => (
                <div key={msg.id} className="px-6 py-3 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-900">
                      {msg.sender?.full_name || 'Unknown'} → {msg.receiver?.full_name || 'Unknown'}
                    </span>
                    <span className="text-[10px] text-muted">{new Date(msg.original_created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-slate-600">{msg.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
