import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Lightbulb, 
  Rss, 
  Users, 
  ArrowRight, 
  ShieldCheck, 
  UserCheck, 
  Globe, 
  MessageSquare, 
  Sparkles, 
  ArrowUpRight,
  FolderOpen,
  FileText,
  Archive,
  Download,
  MapPin,
  Phone,
  Mail,
  Award,
  Building2,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { IdeaCard } from '../components/ideas/IdeaCard';
import { getFileTypeLabel } from '../lib/storage';
import type { Idea, Group, Message, Profile, Asset } from '../types';

interface MiniThread {
  classmate: Profile;
  lastMessage: Message;
  unreadCount: number;
}

export const DashboardPage: React.FC = () => {
  const { profile, isAdmin, user, isSuperAdmin } = useAuth();
  const navigate = useNavigate();

  // Dashboard dynamic states
  const [joinedGroups, setJoinedGroups] = useState<Group[]>([]);
  const [recentIdeas, setRecentIdeas] = useState<Idea[]>([]);
  const [miniThreads, setMiniThreads] = useState<MiniThread[]>([]);
  const [recentAssets, setRecentAssets] = useState<Asset[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);

  const fetchDashboardData = async () => {
    if (!user) return;
    try {
      setLoading(true);

      // 1. Fetch user's joined groups
      const { data: groupsData, error: gError } = await supabase
        .from('group_members')
        .select('group_id, group:groups(*)')
        .eq('profile_id', user.id);

      if (gError) throw gError;
      
      const formattedGroups = (groupsData || [])
        .map((item: any) => item.group)
        .filter((g): g is Group => g !== null);
      
      setJoinedGroups(formattedGroups);

      // 2. Fetch recent global ideas (latest 3 published)
      const { data: ideasData, error: iError } = await supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)')
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(3);

      if (iError) throw iError;
      setRecentIdeas((ideasData || []) as Idea[]);

      // 3. Fetch active direct message threads for Mini Messenger
      const { data: msgsData, error: mError } = await supabase
        .from('messages')
        .select('*')
        .is('group_id', null)
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (mError) throw mError;

      // Filter and structure into unique classmate threads
      const messagesByTeammate: Record<string, Message[]> = {};
      (msgsData || []).forEach((msg: Message) => {
        const partnerId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
        if (!partnerId) return;
        if (!messagesByTeammate[partnerId]) {
          messagesByTeammate[partnerId] = [];
        }
        messagesByTeammate[partnerId].push(msg);
      });

      const partnerIds = Object.keys(messagesByTeammate).slice(0, 3); // Take top 3 most recent chats
      if (partnerIds.length > 0) {
        const { data: partnerProfiles, error: pError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', partnerIds);

        if (pError) throw pError;
        
        const compiledMiniThreads: MiniThread[] = (partnerProfiles || []).map((partner: any) => {
          const partnerMsgs = messagesByTeammate[partner.id] || [];
          const lastMsg = partnerMsgs[0];
          const unread = partnerMsgs.filter(m => m.receiver_id === user.id && !m.is_read).length;

          return {
            classmate: partner as Profile,
            lastMessage: lastMsg,
            unreadCount: unread
          };
        });

        // Sort mini threads by last message date descending
        compiledMiniThreads.sort((a, b) => 
          new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime()
        );

        setMiniThreads(compiledMiniThreads);
      } else {
        setMiniThreads([]);
      }

      // 4. Fetch recent assets
      const { data: assetsData, error: aError } = await supabase
        .from('assets')
        .select('*, uploader:profiles(*)')
        .order('created_at', { ascending: false })
        .limit(4);

      if (aError) throw aError;
      setRecentAssets((assetsData || []) as Asset[]);

    } catch (err) {
      console.error('Error fetching student dashboard widgets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const quickActions = [
    {
      title: 'Submit New Idea',
      description: 'Draft and publish your innovative concepts, projects, or research findings.',
      icon: Lightbulb,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100 hover:bg-indigo-100/50',
      action: () => navigate('/submit-idea'),
    },
    {
      title: 'Collaboration Groups',
      description: 'Join or manage student groups focused on project execution and teamwork.',
      icon: Users,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100/50',
      action: () => navigate('/groups'),
    },
  ];

  const superAdminActions = [
    {
      title: 'Super Admin Console',
      description: 'Global management of departments, roles, project approvals, and audit trail.',
      icon: ShieldCheck,
      color: 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100/50',
      action: () => navigate('/super-admin'),
    }
  ];

  const actionsToRender = isSuperAdmin ? superAdminActions : quickActions;

  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-8 relative overflow-hidden border border-slate-800 shadow-md">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl"></div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-xs font-semibold tracking-wide text-indigo-300 mb-4">
              {isAdmin ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>System Administrator Account</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Authorized Student Member</span>
                </>
              )}
            </div>
            
            <h1 className="text-3xl font-extrabold tracking-tight">
              Welcome back, {profile?.full_name || profile?.username || 'Student'}!
            </h1>
            <p className="text-slate-400 text-sm mt-2 max-w-xl leading-relaxed">
              This portal is your collaborative workspace. Use the quick actions below to submit new ideas, participate in active groups, and exchange project assets.
            </p>
          </div>
        </div>
      </div>

      {/* Joined Collaboration Groups Chips row */}
      {joinedGroups.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-600" />
            <span>My Active Collaboration Teams</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {joinedGroups.map((group) => (
              <Link
                key={group.id}
                to={`/groups/${group.id}`}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:border-indigo-400 rounded-lg text-xs font-bold text-slate-800 shadow-sm hover:shadow transition-all"
              >
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                <span>{group.name}</span>
                <ArrowUpRight className="w-3 h-3 text-slate-400" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Responsive two-column dashboard details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Recent Ideas & Actions (Col-span 2) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Action Matrix */}
          <div className="space-y-3">
            <h2 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {actionsToRender.map((action, idx) => (
                <button
                  key={idx}
                  onClick={action.action}
                  className={`flex items-start text-left p-4.5 bg-white border border-border rounded-xl shadow-sm transition-all duration-200 active:scale-[0.99] group ${action.color}`}
                >
                  <div className="p-2.5 bg-white border border-inherit rounded-lg shadow-sm">
                    <action.icon className="w-5 h-5" />
                  </div>
                  <div className="ml-4 flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 group-hover:text-primary transition-colors text-xs truncate">
                        {action.title}
                      </h3>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-primary group-hover:translate-x-1 transition-all flex-shrink-0" />
                    </div>
                    <p className="text-[10px] text-muted mt-1 leading-relaxed line-clamp-2">
                      {action.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Global Activity Feed */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-indigo-500" />
                <span>Recent Global Activity</span>
              </h2>
              <Link to="/feed" className="text-xs font-bold text-primary hover:text-indigo-700 flex items-center gap-0.5">
                <span>View Global Feed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Dynamic display */}
            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <div key={i} className="bg-white border border-border rounded-xl p-5 shadow-sm space-y-3 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-100"></div>
                      <div className="space-y-1 flex-1">
                        <div className="w-24 h-3 bg-slate-100 rounded"></div>
                        <div className="w-12 h-2.5 bg-slate-50 rounded"></div>
                      </div>
                    </div>
                    <div className="w-3/4 h-4 bg-slate-100 rounded"></div>
                  </div>
                ))}
              </div>
            ) : recentIdeas.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {recentIdeas.map((idea) => (
                  <IdeaCard key={idea.id} idea={idea} />
                ))}
              </div>
            ) : (
              <div className="bg-white border border-border rounded-xl p-10 text-center shadow-sm">
                <Rss className="w-8 h-8 text-slate-350 mx-auto mb-2" />
                <h4 className="text-xs font-bold text-slate-800">Global Feed Empty</h4>
                <p className="text-[10px] text-muted mt-1 leading-relaxed">
                  No concepts have been published by students yet.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Mini Messenger Sidebar (Col-span 1) */}
        <div className="space-y-4">
          <h2 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-purple-500" />
            <span>Mini Messenger</span>
          </h2>

          <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 bg-slate-50 border-b border-border flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase text-slate-600 tracking-wider">Inbox Summary</span>
              <Link 
                to="/messages" 
                className="text-[10px] font-bold text-primary hover:text-indigo-700 flex items-center gap-0.5"
              >
                <span>Full Messenger</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100 p-2 space-y-1 min-h-[220px]">
              {loading ? (
                <div className="space-y-3 p-2 animate-pulse">
                  {[1, 2].map(i => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-100"></div>
                      <div className="space-y-1 flex-1">
                        <div className="w-16 h-3 bg-slate-100 rounded"></div>
                        <div className="w-24 h-2 bg-slate-50 rounded"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : miniThreads.length > 0 ? (
                miniThreads.map((thread) => (
                  <button
                    key={thread.classmate.id}
                    onClick={() => navigate('/messages')}
                    className="w-full flex items-center gap-3 p-2.5 hover:bg-slate-50 rounded-lg text-left transition-colors border border-transparent hover:border-slate-100"
                  >
                    {thread.classmate.avatar_url ? (
                      <img
                        src={thread.classmate.avatar_url}
                        alt={thread.classmate.full_name || 'Classmate'}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 bg-slate-100 text-slate-650 rounded-full flex items-center justify-center font-bold text-[10px] border border-slate-250 uppercase flex-shrink-0">
                        {getInitials(thread.classmate.full_name || thread.classmate.username)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-[11px] font-bold text-slate-900 truncate">
                          {thread.classmate.full_name || thread.classmate.username}
                        </h4>
                        {thread.unreadCount > 0 && (
                          <span className="bg-red-500 text-white font-extrabold text-[8px] px-1.5 py-0.5 rounded-full flex-shrink-0">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted truncate mt-0.5">
                        {thread.lastMessage.content}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="py-12 text-center flex flex-col items-center justify-center px-4">
                  <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-2 border border-purple-100">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-800">No Chats Yet</h4>
                  <p className="text-[9px] text-muted max-w-[150px] mt-1 leading-relaxed">
                    Exchanged direct messages will be previewed here.
                  </p>
                  <button 
                    onClick={() => navigate('/messages')} 
                    className="mt-3.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded text-[9px] border border-slate-200 transition-colors"
                  >
                    Compose Message
                  </button>
                </div>
              )}
            </div>

            {/* Smart Tips panel */}
            <div className="p-3.5 bg-slate-50/60 border-t border-slate-100 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
              <div className="min-w-0">
                <h5 className="text-[9px] font-extrabold text-slate-800 uppercase tracking-wide">Real-time Enabled</h5>
                <p className="text-[9px] text-slate-500 leading-normal mt-0.5">
                  Direct chats utilize fast WebSocket sockets. Keep this portal open to catch collaborator updates.
                </p>
              </div>
            </div>
          </div>

          {/* Recent Assets Widget */}
          <div className="mt-8 space-y-4">
            <h2 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
              <FolderOpen className="w-4 h-4 text-sky-500" />
              <span>Recent Assets</span>
            </h2>

            <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="p-4 bg-slate-50 border-b border-border flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase text-slate-600 tracking-wider">Latest Uploads</span>
                <Link 
                  to="/assets" 
                  className="text-[10px] font-bold text-primary hover:text-indigo-700 flex items-center gap-0.5"
                >
                  <span>Asset Vault</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="divide-y divide-slate-100 p-2 space-y-1">
                {loading ? (
                  <div className="space-y-3 p-2 animate-pulse">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-slate-100"></div>
                        <div className="space-y-1 flex-1">
                          <div className="w-20 h-3 bg-slate-100 rounded"></div>
                          <div className="w-16 h-2 bg-slate-50 rounded"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : recentAssets.length > 0 ? (
                  recentAssets.map((asset) => (
                    <div key={asset.id} className="flex items-center justify-between p-2.5 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-100 group">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 bg-slate-100 text-slate-500 rounded flex items-center justify-center flex-shrink-0">
                          {asset.category === 'project_files' ? <Archive className="w-4 h-4" /> :
                           asset.category === 'documents' ? <FileText className="w-4 h-4" /> :
                           <FolderOpen className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[11px] font-bold text-slate-900 truncate">
                            {asset.name}
                          </h4>
                          <div className="flex items-center gap-2 text-[9px] text-muted mt-0.5">
                            <span className="font-semibold uppercase">{getFileTypeLabel(asset.file_type)}</span>
                            <span>·</span>
                            <span>{asset.uploader?.full_name || 'Member'}</span>
                          </div>
                        </div>
                      </div>
                      <a
                        href={asset.s3_url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center flex flex-col items-center justify-center px-4">
                    <div className="w-8 h-8 bg-sky-50 text-sky-600 rounded-full flex items-center justify-center mb-2 border border-sky-100">
                      <FolderOpen className="w-4 h-4" />
                    </div>
                    <h4 className="text-[11px] font-bold text-slate-800">No Assets Yet</h4>
                    <p className="text-[9px] text-muted mt-1 leading-relaxed max-w-[140px]">
                      Project files will appear here.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* College Information Widget */}
          <div className="mt-8 space-y-4">
            <h2 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-indigo-500" />
              <span>Campus Information</span>
            </h2>

            <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden flex flex-col p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                  Sir M. Visvesvaraya Institute of Technology
                </h3>
                <p className="text-[10px] text-muted font-medium">
                  Affiliated to VTU | Approved by AICTE | Accredited by NAAC with 'A' Grade & NBA
                </p>
              </div>

              <div className="space-y-3 text-xs border-t border-slate-150 pt-3">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                  <span className="text-[11px] text-slate-650 leading-normal">
                    Krishnadevaraya Nagar, Hunasamaranahalli, International Airport Road, Bangalore - 562157
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <span className="text-[11px] text-slate-650">
                    080-28467248, 080-28477024
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <a href="mailto:info@sirmvit.edu" className="text-[11px] text-primary hover:underline">
                    info@sirmvit.edu
                  </a>
                </div>

                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <a 
                    href="https://www.sirmvit.edu/" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-[11px] text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <span>www.sirmvit.edu</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-3 text-[10px] text-slate-500 leading-normal border border-slate-100 flex items-start gap-2">
                <Award className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="font-bold text-slate-700 block mb-0.5">Founded in 1986</span>
                  Established by the Sri Krishnadevaraya Educational Trust on a sprawling 133-acre lush green campus.
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
export default DashboardPage;
