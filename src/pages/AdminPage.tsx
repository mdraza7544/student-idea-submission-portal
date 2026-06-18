import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  Users, Lightbulb, Trash2, Shield, Activity,
  Search, RefreshCw, Ban, CheckCircle2,
  TrendingUp, MessageSquare, FolderOpen, BarChart3,
  Check, X, ClipboardCheck
} from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useAuth } from '../contexts/AuthContext';
import type { Profile, Idea, Group } from '../types';

type AdminTab = 'overview' | 'users' | 'ideas' | 'groups' | 'approvals';

export const AdminPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<Profile[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [metrics, setMetrics] = useState({
    totalUsers: 0, totalIdeas: 0, totalGroups: 0,
    totalMessages: 0, totalAssets: 0, publishedIdeas: 0, draftIdeas: 0
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [ideaFilter, setIdeaFilter] = useState<'all' | 'published' | 'draft' | 'pending_hod' | 'pending_super_admin'>('all');
  const [selectedApprovalIdea, setSelectedApprovalIdea] = useState<Idea | null>(null);
  const [remarks, setRemarks] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  
  // Create User modal state
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserRole, setNewUserRole] = useState<'faculty' | 'hod'>('faculty');
  const [facultyDesignation, setFacultyDesignation] = useState('Assistant Professor');
  const [facultyEmployeeId, setFacultyEmployeeId] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  const { addToast } = useNotifications();
  const { profile: adminProfile } = useAuth();

  const fetchAdminData = useCallback(async () => {
    try {
      setLoading(true);

      const { data: usersData, error: usersErr } = await supabase
        .from('profiles').select('*').order('updated_at', { ascending: false });
      if (usersErr) throw usersErr;

      const { data: ideasData, error: ideasErr } = await supabase
        .from('ideas').select('*, author:profiles!ideas_author_id_fkey(*)').order('created_at', { ascending: false });
      if (ideasErr) throw ideasErr;

      let groupsQuery = supabase
        .from('groups')
        .select('*, creator:profiles!groups_creator_id_fkey(*)')
        .order('created_at', { ascending: false });

      if (adminProfile?.department_id) {
        groupsQuery = groupsQuery.eq('department_id', adminProfile.department_id);
      }

      const { data: groupsData, error: groupsErr } = await groupsQuery;
      if (groupsErr) throw groupsErr;

      const { count: msgCount } = await supabase
        .from('messages').select('*', { count: 'exact', head: true });

      const { count: assetCount } = await supabase
        .from('assets').select('*', { count: 'exact', head: true });

      const published = (ideasData || []).filter(i => i.status === 'published').length;

      setUsers(usersData || []);
      setIdeas(ideasData || []);
      setGroups(groupsData || []);
      setMetrics({
        totalUsers: usersData?.length || 0,
        totalIdeas: ideasData?.length || 0,
        totalGroups: groupsData?.length || 0,
        totalMessages: msgCount || 0,
        totalAssets: assetCount || 0,
        publishedIdeas: published,
        draftIdeas: (ideasData?.length || 0) - published,
      });
    } catch (err: any) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, adminProfile?.department_id]);

  const handleShareWithSuperAdmin = async (groupId: string) => {
    try {
      const { error } = await supabase
        .from('groups')
        .update({ shared_with_super_admin: true })
        .eq('id', groupId);

      if (error) throw error;

      setGroups(prev => prev.map(g => g.id === groupId ? { ...g, shared_with_super_admin: true } : g));
      addToast('Project shared with Super Admin successfully!', 'success');

      // Create audit log
      await supabase.from('audit_logs').insert({
        actor_id: adminProfile?.id,
        action: 'share_with_super_admin',
        target_type: 'group',
        target_id: groupId,
        department_id: adminProfile?.department_id,
        metadata: { shared_at: new Date().toISOString() }
      });
    } catch (err: any) {
      addToast(err.message, 'error');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail || !newUserPassword || !newUserFullName || !newUserUsername) {
      addToast('All fields are required', 'error');
      return;
    }
    if (newUserPassword.length < 6) {
      addToast('Password must be at least 6 characters', 'error');
      return;
    }
    try {
      setCreatingUser(true);
      
      let error;
      if (newUserRole === 'faculty') {
        const res = await supabase.rpc('create_faculty_user', {
          p_email: newUserEmail.trim(),
          p_password: newUserPassword,
          p_full_name: newUserFullName.trim(),
          p_username: newUserUsername.trim().toLowerCase(),
          p_designation: facultyDesignation,
          p_employee_id: facultyEmployeeId.trim() || null
        });
        error = res.error;
      } else {
        const res = await supabase.rpc('create_hod_user', {
          p_email: newUserEmail.trim(),
          p_password: newUserPassword,
          p_full_name: newUserFullName.trim(),
          p_username: newUserUsername.trim().toLowerCase(),
          p_department_id: adminProfile?.department_id
        });
        error = res.error;
      }

      if (error) throw error;

      addToast(`${newUserRole === 'hod' ? 'HOD' : 'Faculty'} account created successfully!`, 'success');
      setShowAddUserModal(false);
      // Reset form
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserFullName('');
      setNewUserUsername('');
      setFacultyDesignation('Assistant Professor');
      setFacultyEmployeeId('');
      setNewUserRole('faculty');
      fetchAdminData();
    } catch (err: any) {
      addToast(err.message || 'Failed to create account', 'error');
    } finally {
      setCreatingUser(false);
    }
  };

  useEffect(() => { fetchAdminData(); }, [fetchAdminData]);

  const handleUpdateRole = async (userId: string, newRole: string) => {
    try {
      const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId);
      if (error) throw error;
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole as any } : u));
      addToast(`Role updated to ${newRole}`, 'success');
    } catch (err: any) { addToast(err.message, 'error'); }
  };

  const handleDeleteIdea = async (ideaId: string) => {
    if (!confirm('Delete this idea permanently?')) return;
    try {
      const { error } = await supabase.from('ideas').delete().eq('id', ideaId);
      if (error) throw error;
      setIdeas(prev => prev.filter(i => i.id !== ideaId));
      setMetrics(prev => ({ ...prev, totalIdeas: prev.totalIdeas - 1 }));
      addToast('Idea deleted', 'success');
    } catch (err: any) { addToast(err.message, 'error'); }
  };

  const handleToggleIdeaStatus = async (ideaId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'published' ? 'draft' : 'published';
    try {
      const { error } = await supabase.from('ideas').update({ status: newStatus }).eq('id', ideaId);
      if (error) throw error;
      setIdeas(prev => prev.map(i => i.id === ideaId ? { ...i, status: newStatus as any } : i));
      addToast(`Idea ${newStatus === 'published' ? 'published' : 'unpublished'}`, 'success');
    } catch (err: any) { addToast(err.message, 'error'); }
  };

  const filteredUsers = users.filter(u =>
    !searchQuery || (u.full_name || '').toLowerCase().includes(searchQuery.toLowerCase())
    || (u.username || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredIdeas = ideas.filter(i =>
    (ideaFilter === 'all' || i.status === ideaFilter) &&
    (!searchQuery || i.title.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const pendingApprovals = ideas.filter(i => i.status === 'pending_hod');

  const handleReview = async (status: 'pending_super_admin' | 'hod_rejected') => {
    if (!selectedApprovalIdea || !adminProfile) return;
    if (!remarks.trim()) {
      addToast('Remarks are required.', 'error');
      return;
    }

    try {
      setActionLoading(true);
      
      const newRemark = {
        role: 'HOD',
        reviewer_id: adminProfile.id,
        content: remarks,
        timestamp: new Date().toISOString(),
        status: status === 'pending_super_admin' ? 'Approved' : 'Rejected'
      };

      const updatedRemarks = [...(selectedApprovalIdea.remarks || []), newRemark];

      const { error } = await supabase
        .from('ideas')
        .update({ 
          status: status,
          remarks: updatedRemarks as any
        })
        .eq('id', selectedApprovalIdea.id);

      if (error) throw error;
      
      addToast(`Project ${status === 'pending_super_admin' ? 'approved and forwarded to Principal' : 'rejected'}.`, 'success');
      setSelectedApprovalIdea(null);
      setRemarks('');
      await fetchAdminData();
    } catch (err: any) {
      console.error('Error reviewing project:', err);
      addToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'approvals', label: 'Pending Approvals', icon: <ClipboardCheck className="w-4 h-4" />, count: pendingApprovals.length },
    { id: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
    { id: 'ideas', label: 'Ideas Database', icon: <Lightbulb className="w-4 h-4" /> },
    { id: 'groups', label: 'Groups', icon: <Activity className="w-4 h-4" /> },
  ];

  const statCards = [
    { label: 'Total Users', value: metrics.totalUsers, icon: Users, color: 'bg-blue-500', bg: 'bg-blue-50' },
    { label: 'Total Ideas', value: metrics.totalIdeas, icon: Lightbulb, color: 'bg-amber-500', bg: 'bg-amber-50' },
    { label: 'Published', value: metrics.publishedIdeas, icon: CheckCircle2, color: 'bg-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Groups', value: metrics.totalGroups, icon: Activity, color: 'bg-indigo-500', bg: 'bg-indigo-50' },
    { label: 'Messages', value: metrics.totalMessages, icon: MessageSquare, color: 'bg-purple-500', bg: 'bg-purple-50' },
    { label: 'Assets', value: metrics.totalAssets, icon: FolderOpen, color: 'bg-sky-500', bg: 'bg-sky-50' },
  ];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            Admin Console
          </h1>
          <p className="text-sm text-muted mt-1">
            Welcome, {adminProfile?.full_name || 'Admin'}. Manage users and content for {adminProfile?.department?.name || 'your department'}.
          </p>
        </div>
        <button onClick={fetchAdminData} className="btn-secondary gap-2 self-start">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); setSearchQuery(''); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-white text-foreground shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            {tab.icon} {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ==================== OVERVIEW TAB ==================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {statCards.map(card => (
              <div key={card.label} className="bg-white border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className={`w-10 h-10 ${card.bg} rounded-lg flex items-center justify-center mb-3`}>
                  <card.icon className={`w-5 h-5 text-${card.color.replace('bg-', '')}`} style={{ color: undefined }} />
                </div>
                <p className="text-2xl font-bold text-foreground">{card.value}</p>
                <p className="text-xs font-semibold text-muted uppercase tracking-wide mt-1">{card.label}</p>
              </div>
            ))}
          </div>

          {/* Recent Users */}
          <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-border bg-slate-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-500" /> Recent Activity
              </h2>
              <button onClick={() => setActiveTab('users')} className="text-xs font-bold text-primary hover:underline">
                View All Users →
              </button>
            </div>
            <div className="divide-y divide-border">
              {users.slice(0, 5).map(u => (
                <div key={u.id} className="flex items-center justify-between px-6 py-3 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs">
                      {(u.full_name || u.username || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{u.full_name || 'Anonymous'}</p>
                      <p className="text-xs text-muted">@{u.username}</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-full tracking-wide ${
                    u.role === 'hod' ? 'bg-indigo-100 text-indigo-700' : 
                    u.role === 'super_admin' ? 'bg-red-100 text-red-700' : 
                    'bg-slate-100 text-slate-600'
                  }`}>{u.role.replace('_', ' ')}</span>
                </div>
              ))}
              {users.length === 0 && (
                <div className="p-8 text-center text-muted text-sm">No users found.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== USERS TAB ==================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search users..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="form-input pl-9"
              />
            </div>
            <span className="text-xs text-muted font-semibold">{filteredUsers.length} users</span>
            <div className="flex-1"></div>
            <button
              onClick={() => setShowAddUserModal(true)}
              className="btn-primary gap-2 text-sm py-2 px-4"
            >
              <Users className="w-4 h-4" /> Add User
            </button>
          </div>

          <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-border">
                    <th className="p-4">User</th>
                    <th className="p-4">Username</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Last Updated</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-indigo-400 text-white flex items-center justify-center font-bold text-xs shrink-0">
                            {(u.full_name || u.username || 'U').charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-sm text-foreground">{u.full_name || 'Anonymous'}</span>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-muted">@{u.username}</td>
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase rounded-full tracking-wide ${
                          u.role === 'hod' ? 'bg-indigo-100 text-indigo-700' : 
                          u.role === 'super_admin' ? 'bg-red-100 text-red-700' : 
                          'bg-slate-100 text-slate-600'
                        }`}>{u.role.replace('_', ' ')}</span>
                      </td>
                      <td className="p-4 text-sm text-muted">
                        {u.updated_at ? new Date(u.updated_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-4">
                        <select
                          value={u.role}
                          onChange={e => handleUpdateRole(u.id, e.target.value)}
                          className="form-input py-1.5 text-xs w-auto bg-white cursor-pointer"
                        >
                          <option value="member">Member</option>
                          <option value="hod">HOD</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted text-sm">No users match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== IDEAS TAB ==================== */}
      {activeTab === 'ideas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search ideas..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="form-input pl-9"
              />
            </div>
            <div className="flex gap-1 bg-slate-100 p-1 rounded-lg flex-wrap">
              {(['all', 'published', 'draft', 'pending_hod', 'pending_super_admin'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setIdeaFilter(f)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                    ideaFilter === f ? 'bg-white text-foreground shadow-sm' : 'text-muted hover:text-foreground'
                  }`}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted font-semibold">{filteredIdeas.length} ideas</span>
          </div>

          <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-border">
                    <th className="p-4">Title</th>
                    <th className="p-4">Author</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredIdeas.map(idea => (
                    <tr key={idea.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 max-w-[280px]">
                        <p className="font-semibold text-sm text-foreground truncate">{idea.title}</p>
                        <p className="text-xs text-muted truncate mt-0.5">{idea.description}</p>
                      </td>
                      <td className="p-4 text-sm text-muted">@{idea.author?.username || '—'}</td>
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase rounded-full tracking-wide ${
                          idea.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}>{idea.status}</span>
                      </td>
                      <td className="p-4 text-sm text-muted">
                        {new Date(idea.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleToggleIdeaStatus(idea.id, idea.status)}
                            className={`p-1.5 rounded transition-colors ${
                              idea.status === 'published'
                                ? 'text-amber-500 hover:bg-amber-50'
                                : 'text-emerald-500 hover:bg-emerald-50'
                            }`}
                            title={idea.status === 'published' ? 'Unpublish' : 'Publish'}
                          >
                            {idea.status === 'published'
                              ? <Ban className="w-4 h-4" />
                              : <CheckCircle2 className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => handleDeleteIdea(idea.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredIdeas.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted text-sm">No ideas found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== GROUPS TAB ==================== */}
      {activeTab === 'groups' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted font-semibold">{groups.length} collaboration groups</span>
          </div>

          <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-border">
                    <th className="p-4">Group Name</th>
                    <th className="p-4">Creator</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Sharing status</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {groups.map(group => (
                    <tr key={group.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 max-w-[280px]">
                        <p className="font-semibold text-sm text-foreground truncate">{group.name}</p>
                        <p className="text-xs text-muted truncate mt-0.5">{group.description || 'No description'}</p>
                      </td>
                      <td className="p-4 text-sm text-muted">@{group.creator?.username || '—'}</td>
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase rounded-full tracking-wide ${
                          group.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                        }`}>{group.status}</span>
                      </td>
                      <td className="p-4 text-sm text-muted">
                        {group.shared_with_super_admin ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase bg-indigo-100 text-indigo-700 rounded-full">
                            Shared with Super Admin
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase bg-slate-100 text-slate-600 rounded-full">
                            Not Shared
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        {group.status === 'completed' && !group.shared_with_super_admin && (
                          <button
                            onClick={() => handleShareWithSuperAdmin(group.id)}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-bold transition-all"
                          >
                            Share with Super Admin
                          </button>
                        )}
                        {group.status !== 'completed' && (
                          <span className="text-xs text-slate-400 italic">Complete project to share</span>
                        )}
                        {group.shared_with_super_admin && (
                          <span className="text-xs text-emerald-600 font-semibold">Shared</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {groups.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted text-sm">No groups found in this department.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* ==================== APPROVALS TAB ==================== */}
      {activeTab === 'approvals' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-2">Pending Approvals ({pendingApprovals.length})</h2>
            {pendingApprovals.map(project => (
              <div 
                key={project.id}
                onClick={() => {
                  setSelectedApprovalIdea(project);
                  setRemarks('');
                }}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  selectedApprovalIdea?.id === project.id 
                    ? 'border-indigo-500 bg-indigo-50/50 shadow-sm' 
                    : 'border-border bg-white hover:border-indigo-300'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-slate-900">{project.title}</h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full whitespace-nowrap ml-2">
                    Pending HOD
                  </span>
                </div>
                <p className="text-xs text-muted line-clamp-2">{project.description}</p>
                <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
                  <span>By: {project.author?.full_name || project.author?.username}</span>
                  <span>•</span>
                  <span>Type: {project.type === 'faculty_project' ? 'Faculty Project' : 'Individual'}</span>
                </div>
              </div>
            ))}
            {pendingApprovals.length === 0 && (
              <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-slate-900">All Caught Up!</h3>
                <p className="text-xs text-muted mt-1">No pending ideas await your approval.</p>
              </div>
            )}
          </div>

          <div>
            {selectedApprovalIdea ? (
              <div className="bg-white border border-border rounded-xl shadow-sm sticky top-24 overflow-hidden">
                <div className="p-6 border-b border-border bg-slate-50">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full">
                      {selectedApprovalIdea.type === 'faculty_project' ? 'Faculty Project' : 'Individual Idea'}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{selectedApprovalIdea.title}</h2>
                  <p className="text-xs text-slate-600 mt-2 whitespace-pre-wrap">{selectedApprovalIdea.content}</p>
                  
                  {/* Previous Remarks History */}
                  {selectedApprovalIdea.remarks && selectedApprovalIdea.remarks.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Review History</h4>
                      <div className="space-y-2">
                        {selectedApprovalIdea.remarks.map((rmk, idx) => (
                          <div key={idx} className="p-3 bg-white border border-slate-200 rounded-lg text-xs">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-bold text-slate-800">{rmk.role} Review</span>
                              <span className="text-[10px] text-muted">{new Date(rmk.timestamp).toLocaleDateString()}</span>
                            </div>
                            <p className="text-slate-600">{rmk.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="p-6 space-y-4 bg-white">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                      HOD Remarks <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Provide feedback on the project proposal..."
                      className="form-input min-h-[100px] py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      disabled={actionLoading}
                      onClick={() => handleReview('hod_rejected')}
                      className="flex-1 py-2.5 px-4 bg-white border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <X className="w-4 h-4" />
                      <span>Reject Idea</span>
                    </button>
                    <button
                      disabled={actionLoading}
                      onClick={() => handleReview('pending_super_admin')}
                      className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      <span>Approve & Forward to Principal</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-12 text-center text-slate-500 flex flex-col items-center">
                <ClipboardCheck className="w-8 h-8 mb-3 text-slate-400" />
                <p className="text-sm font-semibold">Select a project to review</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-border flex justify-between items-center bg-slate-50">
              <h3 className="text-lg font-bold text-foreground">Create Staff Account</h3>
              <button onClick={() => setShowAddUserModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-sm text-blue-800 mb-2">
                This will create a new user in your department ({adminProfile?.department?.name}).
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Role</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as 'faculty' | 'hod')}
                  className="form-input w-full"
                >
                  <option value="faculty">Faculty (Can review projects)</option>
                  <option value="hod">HOD (Co-Admin of the department)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newUserFullName}
                  onChange={(e) => setNewUserFullName(e.target.value)}
                  className="form-input w-full"
                  placeholder="e.g. Dr. Jane Smith"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={newUserUsername}
                  onChange={(e) => setNewUserUsername(e.target.value)}
                  className="form-input w-full"
                  placeholder="e.g. janesmith"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="form-input w-full"
                  placeholder="staff@college.edu"
                />
              </div>

              {newUserRole === 'faculty' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Designation</label>
                    <input
                      type="text"
                      value={facultyDesignation}
                      onChange={(e) => setFacultyDesignation(e.target.value)}
                      className="form-input w-full"
                      placeholder="e.g. Assistant Professor"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Employee ID</label>
                    <input
                      type="text"
                      value={facultyEmployeeId}
                      onChange={(e) => setFacultyEmployeeId(e.target.value)}
                      className="form-input w-full"
                      placeholder="Optional"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Temporary Password</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  className="form-input w-full"
                  placeholder="Min. 6 characters"
                />
                <p className="text-xs text-muted mt-1">Share this password securely with the staff member.</p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="btn-secondary flex-1"
                  disabled={creatingUser}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="btn-primary flex-1"
                >
                  {creatingUser ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating...
                    </span>
                  ) : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
