import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { IdeaCard } from '../components/ideas/IdeaCard';
import { FileUploader } from '../components/assets/FileUploader';
import type { Group, GroupMember, Idea, Asset } from '../types';
import { 
  Users, 
  Globe, 
  Lock, 
  Calendar, 
  ArrowLeft, 
  Plus, 
  Lightbulb, 
  FolderOpen, 
  UserPlus, 
  LogOut, 
  ShieldAlert,
  FileText,
  Upload,
  CheckCircle2,
  Search,
  X,
  UserMinus
} from 'lucide-react';
import { markGroupCompleted } from '../services/projectCompletion.service';

export const GroupDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAdmin: isHodOrAdmin, isSuperAdmin } = useAuth();
  const { addToast } = useNotifications();

  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'members' | 'ideas' | 'assets'>('members');
  const [showUploader, setShowUploader] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  useEffect(() => {
    if (!searchQuery || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }
    const fetchSearch = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .ilike('full_name', `%${searchQuery}%`)
        .eq('role', 'member')
        .limit(10);
      setSearchResults(data || []);
    };
    const timeoutId = setTimeout(fetchSearch, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleAddMember = async (profileId: string) => {
    if (!group) return;
    try {
      setActionLoading(true);
      const { error } = await supabase.from('group_members').insert({
        group_id: group.id,
        profile_id: profileId,
        role: 'member'
      });
      if (error) throw error;
      addToast('Member added successfully', 'success');
      setShowAddModal(false);
      setSearchQuery('');
      await fetchGroupDetails();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to add member');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveMember = async (profileId: string) => {
    if (!group) return;
    if (!window.confirm('Remove this member from the group?')) return;
    try {
      setActionLoading(true);
      const { error } = await supabase.from('group_members').delete().eq('group_id', group.id).eq('profile_id', profileId);
      if (error) throw error;
      addToast('Member removed', 'success');
      await fetchGroupDetails();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to remove member');
    } finally {
      setActionLoading(false);
    }
  };

  const fetchGroupDetails = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setErrorMsg(null);

      // 1. Fetch Group details
      const groupRes = await supabase
        .from('groups')
        .select('*')
        .eq('id', id)
        .single();

      if (groupRes.error) throw groupRes.error;
      setGroup(groupRes.data as Group);

      // 2. Fetch Group Members
      const membersRes = await supabase
        .from('group_members')
        .select('*, profile:profiles(*)')
        .eq('group_id', id);

      if (membersRes.error) throw membersRes.error;
      setMembers((membersRes.data || []) as GroupMember[]);

      // 3. Fetch Group Ideas
      const ideasRes = await supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)')
        .eq('group_id', id)
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      if (ideasRes.error) throw ideasRes.error;
      setIdeas((ideasRes.data || []) as Idea[]);

      // 4. Fetch Group Assets
      const assetsRes = await supabase
        .from('assets')
        .select('*, uploader:profiles(*)')
        .eq('group_id', id)
        .order('created_at', { ascending: false });

      if (assetsRes.error) throw assetsRes.error;
      setAssets((assetsRes.data || []) as Asset[]);

    } catch (err: any) {
      console.error('Error loading group details:', err);
      setErrorMsg(err.message || 'Group not found or connection failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupDetails();
  }, [id]);

  const handleDeleteGroup = async () => {
    if (!user || !group) return;
    
    const isHod = user?.role === 'hod';
    const msg = isHod 
      ? 'As HOD, are you sure you want to completely dismantle this group? This will remove all members, but their submitted projects will be preserved.'
      : 'As the Group Admin, are you sure you want to delete this group?';
      
    if (!window.confirm(msg)) return;

    try {
      setActionLoading(true);
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', group.id);

      if (error) throw error;
      addToast('Group has been removed.', 'success');
      navigate('/groups');
    } catch (err: any) {
      console.error('Error deleting group:', err);
      alert(err.message || 'Failed to delete group.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (!user || !group) return;
    
    // Prevent leaving if they are the group creator
    if (user.id === group.creator_id) {
      alert("As the creator of this group, you cannot leave it. You must manage it or system administrators can adjust group settings.");
      return;
    }

    const confirmLeave = window.confirm('Are you sure you want to leave this collaboration group?');
    if (!confirmLeave) return;

    try {
      setActionLoading(true);
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', group.id)
        .eq('profile_id', user.id);

      if (error) throw error;
      await fetchGroupDetails();
    } catch (err: any) {
      console.error('Error leaving group:', err);
      alert(err.message || 'Failed to leave group.');
    } finally {
      setActionLoading(false);
    }
  };

  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const handleMarkCompleted = async () => {
    if (!user || !group) return;
    const confirmComplete = window.confirm(
      'Mark this project as completed? This action signals the project is ready for university review and sharing. Ideas will be marked as completed.'
    );
    if (!confirmComplete) return;

    try {
      setActionLoading(true);
      await markGroupCompleted(group.id, user.id);
      addToast('Project marked as completed!', 'success');
      await fetchGroupDetails();
    } catch (err: any) {
      console.error('Error completing project:', err);
      addToast(err.message || 'Failed to mark project as completed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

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

  if (errorMsg || !group) {
    return (
      <div className="bg-white border border-border rounded-xl p-12 text-center max-w-lg mx-auto shadow-sm">
        <h3 className="text-base font-bold text-slate-900">Group Not Found</h3>
        <p className="text-xs text-muted mt-2">{errorMsg || 'This collaboration group does not exist.'}</p>
        <button onClick={() => navigate('/groups')} className="btn-primary mt-6 text-xs px-4 py-2">
          Back to Groups
        </button>
      </div>
    );
  }

  const isMember = members.some(m => m.profile_id === user?.id);
  const userMemberRecord = members.find(m => m.profile_id === user?.id);
  const isAdmin = userMemberRecord?.role === 'admin' || user?.id === group.creator_id;
  
  const formattedDate = new Date(group.created_at).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back button and Member actions */}
      <div className="flex items-center justify-between">
        <button 
          onClick={() => navigate('/groups')}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-primary font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Groups Directory</span>
        </button>

        <div className="flex items-center gap-2">
          {!isSuperAdmin && (
            isMember ? (
              <button
                onClick={handleLeaveGroup}
                disabled={actionLoading || group.status === 'completed'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-bold transition-all disabled:opacity-55"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Group</span>
              </button>
            ) : null
          )}
          
          {/* Delete/Dismantle button */}
          {(isAdmin || (user?.role === 'hod')) && (
            <button
              onClick={handleDeleteGroup}
              disabled={actionLoading}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-55"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{user?.role === 'hod' ? 'Dismantle Group' : 'Delete Group'}</span>
            </button>
          )}
          {/* Mark as Completed button — visible to group admins and HODs */}
          {(isAdmin || isHodOrAdmin) && group.status === 'active' && (
            <button
              onClick={handleMarkCompleted}
              disabled={actionLoading}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-55"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark as Completed</span>
            </button>
          )}
        </div>
      </div>

      {/* Completed Status Banner */}
      {group.status === 'completed' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-800">Project Completed</p>
            <p className="text-xs text-emerald-600">This project has been marked as completed and is pending university review and sharing.</p>
          </div>
        </div>
      )}

      {/* Main Info Card */}
      <div className="bg-white border border-border rounded-xl p-6 md:p-8 shadow-sm space-y-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            {group.is_public ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 border border-emerald-100 text-emerald-700">
                <Globe className="w-3 h-3" />
                <span>Public Team</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-50 border border-slate-200 text-slate-600">
                <Lock className="w-3 h-3" />
                <span>Private invite-only</span>
              </span>
            )}
            {isMember && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 border border-indigo-100 text-indigo-700">
                <span>Joined collaborator</span>
              </span>
            )}
            {isAdmin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-50 border border-purple-100 text-purple-700">
                <ShieldAlert className="w-3 h-3" />
                <span>Team administrator</span>
              </span>
            )}
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {group.name}
          </h1>

          <p className="text-xs text-slate-600 leading-relaxed max-w-2xl whitespace-pre-wrap">
            {group.description || 'No description provided for this group.'}
          </p>

          <div className="flex items-center gap-4 text-[10px] text-muted border-t border-slate-100 pt-4">
            <div className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>{members.length} Active Members</span>
            </div>
            <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Founded {formattedDate}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Switcher Headers */}
      <div className="border-b border-border flex items-center gap-6">
        <button
          onClick={() => setActiveTab('members')}
          className={`pb-3 text-sm font-semibold relative transition-colors ${
            activeTab === 'members' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span>Collaborators</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {members.length}
            </span>
          </div>
        </button>
        <button
          onClick={() => setActiveTab('ideas')}
          className={`pb-3 text-sm font-semibold relative transition-colors ${
            activeTab === 'ideas' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4" />
            <span>Team Proposals</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {ideas.length}
            </span>
          </div>
        </button>
        <button
          onClick={() => setActiveTab('assets')}
          className={`pb-3 text-sm font-semibold relative transition-colors ${
            activeTab === 'assets' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4" />
            <span>Shared Asset Vault</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {assets.length}
            </span>
          </div>
        </button>
      </div>

      {/* Dynamic Tab Body Section */}
      <div className="space-y-4">
        {activeTab === 'members' && (
        <div className="space-y-4">
          {isAdmin && group.status !== 'completed' && (
            <div className="flex justify-end">
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-primary h-9 px-4 flex items-center gap-1.5 text-xs font-bold"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Member</span>
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {members.map((member) => (
              <div key={member.profile_id} className="bg-white border border-border rounded-xl p-4 shadow-sm flex items-center gap-3">
                {member.profile?.avatar_url ? (
                  <img
                    src={member.profile.avatar_url}
                    alt={member.profile.full_name || 'Collaborator'}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs border border-slate-200 uppercase flex-shrink-0">
                    {getInitials(member.profile?.full_name || member.profile?.username || null)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-slate-900 truncate">
                    {member.profile?.full_name || member.profile?.username || 'Collaborator'}
                  </h4>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                      member.role === 'admin' 
                        ? 'bg-purple-50 text-purple-700 border-purple-100'
                        : 'bg-slate-50 text-slate-600 border-slate-100'
                    }`}>
                      {member.role}
                    </span>
                  </div>
                </div>
                {isAdmin && member.profile_id !== user?.id && (
                  <button
                    onClick={() => handleRemoveMember(member.profile_id)}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-auto"
                    title="Remove Member"
                  >
                    <UserMinus className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        )}

        {activeTab === 'ideas' && (
          ideas.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {ideas.map((idea) => (
                <IdeaCard key={idea.id} idea={idea} />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-md mx-auto flex flex-col items-center">
              <Lightbulb className="w-10 h-10 text-slate-400 mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Group Proposals</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                This team has not associated any published ideas to this group workspace yet.
              </p>
              {isMember && (
                <Link to="/submit-idea" className="btn-primary mt-4 text-xs font-semibold px-4 py-2 flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Submit Group Idea</span>
                </Link>
              )}
            </div>
          )
        )}

        {activeTab === 'assets' && (
          <div className="space-y-4">
            {/* Upload toggle button for group members */}
            {isMember && (
              <div className="flex justify-end">
                <button
                  onClick={() => setShowUploader(!showUploader)}
                  className={`h-9 px-4 flex items-center gap-1.5 text-xs font-bold rounded-lg border transition-all ${
                    showUploader
                      ? 'bg-slate-100 border-slate-200 text-slate-700'
                      : 'btn-primary'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{showUploader ? 'Hide Uploader' : 'Upload to Group'}</span>
                </button>
              </div>
            )}

            {/* Inline file uploader pre-bound to this group */}
            {showUploader && isMember && group && (
              <FileUploader
                groups={[group]}
                defaultGroupId={group.id}
                onUploadComplete={fetchGroupDetails}
              />
            )}

            {/* Asset listing */}
            {assets.length > 0 ? (
              <div className="bg-white border border-border rounded-xl shadow-sm divide-y divide-border">
                {assets.map((asset) => (
                  <div key={asset.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 bg-slate-50 border border-slate-150 rounded flex items-center justify-center text-slate-400 flex-shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate">{asset.name}</h4>
                        <p className="text-[10px] text-muted">
                          Uploaded by {asset.uploader?.full_name || 'Team member'} · {new Date(asset.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <a
                      href={asset.s3_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 text-[10px] font-bold border border-slate-200 hover:bg-slate-50 text-slate-700 rounded transition-colors flex-shrink-0"
                    >
                      Download
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              !showUploader && (
                <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-md mx-auto flex flex-col items-center">
                  <FolderOpen className="w-10 h-10 text-slate-400 mb-2" />
                  <h3 className="text-sm font-bold text-slate-800">Asset Vault Empty</h3>
                  <p className="text-xs text-muted mt-1 leading-relaxed">
                    No shared files, schematics, or PDFs have been uploaded to this collaboration workspace.
                  </p>
                  {isMember && (
                    <button
                      onClick={() => setShowUploader(true)}
                      className="btn-primary mt-4 text-xs font-semibold px-4 py-2 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Upload First File</span>
                    </button>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-border w-full max-w-md rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-slate-50 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">Add Group Member</h2>
              <button onClick={() => setShowAddModal(false)} className="p-1 hover:bg-slate-200 text-slate-500 rounded-full transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search student by name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="form-input h-10 pl-9"
                />
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {searchResults.map(p => {
                  const alreadyInGroup = members.some(m => m.profile_id === p.id);
                  return (
                    <div key={p.id} className="flex items-center justify-between p-2 hover:bg-slate-50 rounded border border-transparent hover:border-slate-100">
                      <div className="flex items-center gap-2">
                        {p.avatar_url ? (
                          <img src={p.avatar_url} alt={p.full_name} className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600">
                            {getInitials(p.full_name)}
                          </div>
                        )}
                        <span className="text-sm font-semibold text-slate-800">{p.full_name || p.username}</span>
                      </div>
                      <button
                        onClick={() => handleAddMember(p.id)}
                        disabled={alreadyInGroup || actionLoading}
                        className="btn-primary text-[10px] px-3 py-1 disabled:opacity-50"
                      >
                        {alreadyInGroup ? 'Added' : 'Add'}
                      </button>
                    </div>
                  );
                })}
                {searchQuery.length > 1 && searchResults.length === 0 && (
                  <p className="text-center text-xs text-muted py-4">No students found matching "{searchQuery}"</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default GroupDetailPage;
