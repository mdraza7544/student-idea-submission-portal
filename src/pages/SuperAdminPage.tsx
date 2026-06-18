import React, { useEffect, useState } from 'react';
import {
  ShieldAlert, Building2, Users, CheckCircle2, Share2,
  History, TrendingDown, Trophy, BarChart3, ClipboardList, Plus,
  User, Phone, BookOpen, Award
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { demoteFromHod, getAuditLogs } from '../services/roleManagement.service';
import { getCompletedProjects } from '../services/projectCompletion.service';
import { shareProject, getSharedProjects } from '../services/archive.service';
import type { Department, Profile, Group, AuditLog, SharedProject, Idea } from '../types';

type SuperAdminTab = 'departments' | 'students' | 'hods' | 'approvals' | 'completed' | 'shared' | 'audit';

export const SuperAdminPage: React.FC = () => {
  const { user } = useAuth();
  const { addToast } = useNotifications();
  const [activeTab, setActiveTab] = useState<SuperAdminTab>('departments');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [completedProjects, setCompletedProjects] = useState<Group[]>([]);
  const [sharedProjects, setSharedProjects] = useState<SharedProject[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);

  // Student filtering state
  const [selectedStudentDeptId, setSelectedStudentDeptId] = useState<string>('all');

  // Detail Modal state
  const [viewingGroupId, setViewingGroupId] = useState<string | null>(null);
  const [viewingGroupDetail, setViewingGroupDetail] = useState<any | null>(null);
  const [loadingGroupDetail, setLoadingGroupDetail] = useState(false);

  // Share modal state
  const [shareModalGroupId, setShareModalGroupId] = useState<string | null>(null);
  const [shareTitle, setShareTitle] = useState('');
  const [shareSummary, setShareSummary] = useState('');
  const [shareLoading, setShareLoading] = useState(false);

  // Approval state
  const [selectedApprovalIdea, setSelectedApprovalIdea] = useState<Idea | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState('');
  const [approvalLoading, setApprovalLoading] = useState(false);

  // Create HOD modal state
  const [showAddHodModal, setShowAddHodModal] = useState(false);
  const [hodEmail, setHodEmail] = useState('');
  const [hodPassword, setHodPassword] = useState('');
  const [hodFullName, setHodFullName] = useState('');
  const [hodUsername, setHodUsername] = useState('');
  const [hodDeptId, setHodDeptId] = useState('');
  const [creatingHod, setCreatingHod] = useState(false);

  useEffect(() => {
    const fetchGroupDetail = async () => {
      if (!viewingGroupId) {
        setViewingGroupDetail(null);
        return;
      }
      setLoadingGroupDetail(true);
      try {
        const [groupRes, membersRes, ideasRes, assetsRes] = await Promise.all([
          supabase.from('groups').select('*, department:departments(*)').eq('id', viewingGroupId).single(),
          supabase.from('group_members').select('*, profile:profiles(*, department:departments(*))').eq('group_id', viewingGroupId),
          supabase.from('ideas').select('*, author:profiles!ideas_author_id_fkey(*)').eq('group_id', viewingGroupId),
          supabase.from('assets').select('*, uploader:profiles(*)').eq('group_id', viewingGroupId),
        ]);

        if (groupRes.error) throw groupRes.error;

        const members = membersRes.data || [];
        const memberIds = members.map(m => m.profile_id);

        let messages: any[] = [];
        if (memberIds.length > 0) {
          const messagesRes = await supabase
            .from('messages')
            .select('*, sender:profiles(*), receiver:profiles(*)')
            .in('sender_id', memberIds)
            .in('receiver_id', memberIds)
            .order('created_at');
          if (messagesRes.data) messages = messagesRes.data;
        }

        let hodData = null;
        if (groupRes.data?.department_id) {
          const hodRes = await supabase
            .from('profiles')
            .select('*')
            .eq('department_id', groupRes.data.department_id)
            .eq('role', 'hod')
            .maybeSingle();
          if (hodRes.data) hodData = hodRes.data;
        }

        setViewingGroupDetail({
          group: groupRes.data,
          members,
          ideas: ideasRes.data || [],
          assets: assetsRes.data || [],
          messages,
          hod: hodData,
        });
      } catch (err: any) {
        addToast(err.message || 'Failed to fetch group details', 'error');
        setViewingGroupId(null);
      } finally {
        setLoadingGroupDetail(false);
      }
    };

    fetchGroupDetail();
  }, [viewingGroupId]);

  const handleCreateHod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hodEmail || !hodPassword || !hodFullName || !hodUsername || !hodDeptId) {
      addToast('All fields are required', 'error');
      return;
    }
    if (hodPassword.length < 6) {
      addToast('Password must be at least 6 characters', 'error');
      return;
    }
    try {
      setCreatingHod(true);
      const { error } = await supabase.rpc('create_hod_user', {
        p_email: hodEmail.trim(),
        p_password: hodPassword,
        p_full_name: hodFullName.trim(),
        p_username: hodUsername.trim().toLowerCase(),
        p_department_id: hodDeptId
      });

      if (error) throw error;

      addToast('HOD account created successfully!', 'success');
      setShowAddHodModal(false);
      // Reset form
      setHodEmail('');
      setHodPassword('');
      setHodFullName('');
      setHodUsername('');
      setHodDeptId('');
      fetchData();
    } catch (err: any) {
      addToast(err.message || 'Failed to create HOD account', 'error');
    } finally {
      setCreatingHod(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [deptRes, profRes, ideasRes] = await Promise.all([
        supabase.from('departments').select('*').order('name'),
        supabase.from('profiles').select('*, department:departments(*)').order('full_name'),
        supabase.from('ideas').select('*, author:profiles!ideas_author_id_fkey(*)').eq('status', 'pending_super_admin').order('created_at', { ascending: false }),
      ]);

      if (deptRes.data) setDepartments(deptRes.data as Department[]);
      if (profRes.data) setProfiles(profRes.data as Profile[]);
      if (ideasRes.data) setPendingApprovals(ideasRes.data as Idea[]);

      // Load tab-specific data
      const [completed, shared, logs] = await Promise.all([
        getCompletedProjects(),
        getSharedProjects(),
        getAuditLogs(),
      ]);

      setCompletedProjects(completed || []);
      setSharedProjects(shared || []);
      setAuditLogs(logs || []);
    } catch (err) {
      console.error('Error fetching super admin data:', err);
    } finally {
      setLoading(false);
    }
  };


  const handleDemote = async (userId: string) => {
    if (!user) return;
    if (!confirm('Demote this HOD back to member?')) return;
    try {
      await demoteFromHod(userId, user.id, 'Demoted via Super Admin Console');
      setProfiles(prev => prev.map(p => p.id === userId ? { ...p, role: 'member' } : p));
      addToast('User demoted to member', 'success');
      fetchData();
    } catch (err: any) {
      addToast(err.message || 'Failed to demote user', 'error');
    }
  };

  const handleShareProject = async () => {
    if (!user || !shareModalGroupId || !shareTitle.trim()) return;
    try {
      setShareLoading(true);
      await shareProject(shareModalGroupId, user.id, shareTitle.trim(), shareSummary.trim() || undefined);
      addToast('Project shared university-wide!', 'success');
      setShareModalGroupId(null);
      setShareTitle('');
      setShareSummary('');
      fetchData();
    } catch (err: any) {
      addToast(err.message || 'Failed to share project', 'error');
    } finally {
      setShareLoading(false);
    }
  };

  const handleReview = async (status: 'published' | 'super_admin_rejected') => {
    if (!selectedApprovalIdea || !user) return;
    if (status === 'super_admin_rejected' && !approvalRemarks.trim()) {
      addToast('Remarks are required for rejection.', 'error');
      return;
    }

    try {
      setApprovalLoading(true);
      
      const updatedRemarks = [...(selectedApprovalIdea.remarks || [])];
      
      if (approvalRemarks.trim()) {
        updatedRemarks.push({
          role: 'Principal',
          reviewer_id: user.id,
          content: approvalRemarks,
          timestamp: new Date().toISOString(),
          status: status === 'published' ? 'Approved' : 'Rejected'
        });
      }

      const { error } = await supabase
        .from('ideas')
        .update({ 
          status: status,
          remarks: updatedRemarks as any
        })
        .eq('id', selectedApprovalIdea.id);

      if (error) throw error;
      
      addToast(`Project ${status === 'published' ? 'published globally' : 'rejected'}.`, 'success');
      setSelectedApprovalIdea(null);
      setApprovalRemarks('');
      await fetchData();
    } catch (err: any) {
      console.error('Error reviewing project:', err);
      addToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setApprovalLoading(false);
    }
  };

  const tabs: { id: SuperAdminTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'departments', label: 'Departments', icon: <Building2 className="w-4 h-4" /> },
    { id: 'students', label: 'Students', icon: <Users className="w-4 h-4" /> },
    { id: 'hods', label: 'HODs', icon: <User className="w-4 h-4" /> },
    { id: 'approvals', label: 'Approvals', icon: <ClipboardList className="w-4 h-4" />, count: pendingApprovals.length },
    { id: 'completed', label: 'Completed', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'shared', label: 'Shared Archive', icon: <Trophy className="w-4 h-4" /> },
    { id: 'audit', label: 'Audit Log', icon: <History className="w-4 h-4" /> },
  ];

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const getDeptUserCount = (deptId: string) => profiles.filter(p => p.department_id === deptId).length;
  const getDeptHod = (deptId: string) => profiles.find(p => p.department_id === deptId && p.role === 'hod');
  const students = profiles.filter(p => p.role === 'member');
  const filteredStudents = selectedStudentDeptId === 'all'
    ? students
    : students.filter(s => s.department_id === selectedStudentDeptId);
  const alreadySharedGroupIds = new Set(sharedProjects.map(sp => sp.group_id));

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 text-red-600 mb-2">
          <ShieldAlert className="w-6 h-6" />
          <h1 className="text-2xl font-bold text-slate-900">Super Admin Console</h1>
        </div>
        <p className="text-muted text-sm">Global management of departments, roles, project approvals, and audit trail.</p>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-4">
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
            <p className="text-2xl font-bold text-foreground">{departments.length}</p>
            <p className="text-xs text-muted font-semibold uppercase">Departments</p>
          </div>
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
            <p className="text-2xl font-bold text-foreground">{profiles.filter(p => p.role === 'member').length}</p>
            <p className="text-xs text-muted font-semibold uppercase">Students</p>
          </div>
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
            <p className="text-2xl font-bold text-foreground">{profiles.filter(p => p.role === 'hod').length}</p>
            <p className="text-xs text-muted font-semibold uppercase">HODs</p>
          </div>
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
            <p className="text-2xl font-bold text-foreground">{completedProjects.length}</p>
            <p className="text-xs text-muted font-semibold uppercase">Completed</p>
          </div>
          <div className="bg-white border border-border rounded-xl p-4 shadow-sm">
            <p className="text-2xl font-bold text-foreground">{sharedProjects.length}</p>
            <p className="text-xs text-muted font-semibold uppercase">Shared</p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${activeTab === tab.id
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

      {/* ==================== DEPARTMENTS TAB ==================== */}
      {activeTab === 'departments' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-medium">Department</th>
                  <th className="px-6 py-3 font-medium">Code</th>
                  <th className="px-6 py-3 font-medium">Members</th>
                  <th className="px-6 py-3 font-medium">HOD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map(dept => {
                  const hod = getDeptHod(dept.id);
                  return (
                    <tr key={dept.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4 font-semibold text-slate-900">{dept.name}</td>
                      <td className="px-6 py-4"><span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded">{dept.code}</span></td>
                      <td className="px-6 py-4">{getDeptUserCount(dept.id)}</td>
                      <td className="px-6 py-4">
                        {hod ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-800">
                            {hod.full_name || hod.username}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Not assigned</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== STUDENTS TAB ==================== */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white px-6 py-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Department Filter:</span>
              <select
                value={selectedStudentDeptId}
                onChange={(e) => setSelectedStudentDeptId(e.target.value)}
                className="text-xs font-bold border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 text-slate-700 outline-none focus:border-primary"
              >
                <option value="all">All Departments</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {filteredStudents.length} Students Listed
            </span>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-medium">Student Info</th>
                    <th className="px-6 py-3 font-medium">USN</th>
                    <th className="px-6 py-3 font-medium">Department</th>
                    <th className="px-6 py-3 font-medium">Academic Info</th>
                    <th className="px-6 py-3 font-medium">Contact</th>
                    <th className="px-6 py-3 font-medium">Institution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map(student => (
                    <tr key={student.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">
                          {student.first_name 
                            ? `${student.first_name} ${student.middle_name ? student.middle_name + ' ' : ''}${student.last_name || ''}`
                            : (student.full_name || student.username)}
                        </div>
                        <div className="text-xs text-muted">@{student.username}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs font-bold text-primary bg-primary/5 border border-primary/10 px-2 py-0.5 rounded">
                          {student.usn || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-700">
                        {student.department?.name || 'No Department'}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600 space-y-0.5">
                        <div><span className="font-semibold text-slate-700">Sem:</span> {student.semester || 'N/A'}</div>
                        <div><span className="font-semibold text-slate-700">Batch:</span> {student.batch || 'N/A'} ({student.course_year || 'N/A'})</div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {student.mobile_number || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400 space-y-0.5">
                        <div>{student.college_name || 'Sir MVIT'}</div>
                        <div className="text-[10px]">{student.university || 'VTU'}</div>
                      </td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-muted text-xs">
                        No students found for this department.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== HODs TAB ==================== */}
      {activeTab === 'hods' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white px-6 py-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">
              {profiles.filter(p => p.role === 'hod').length} total HOD accounts
            </span>
            <button
              onClick={() => setShowAddHodModal(true)}
              className="btn-primary h-9 px-4 flex items-center gap-1.5 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Create HOD Account</span>
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-medium">HOD Info</th>
                    <th className="px-6 py-3 font-medium">Department</th>
                    <th className="px-6 py-3 font-medium">Role</th>
                    <th className="px-6 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profiles.filter(p => p.role === 'hod').map(hod => (
                    <tr key={hod.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{hod.full_name || hod.username}</div>
                        <div className="text-xs text-muted">@{hod.username}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800">
                          {hod.department?.name || 'No Department'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-800">
                          HOD
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleDemote(hod.id)}
                          className="text-xs font-medium text-red-600 hover:text-red-900 bg-red-50 px-3 py-1.5 rounded-md hover:bg-red-100 transition-colors"
                        >
                          <TrendingDown className="w-3 h-3 inline mr-1" />
                          Demote to Member
                        </button>
                      </td>
                    </tr>
                  ))}
                  {profiles.filter(p => p.role === 'hod').length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-muted text-xs">
                        No HODs registered yet. Click "Create HOD Account" to add one manually.
                      </td>
                    </tr>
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
            <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-2">Pending Final Approvals ({pendingApprovals.length})</h2>
            {pendingApprovals.map(project => (
              <div 
                key={project.id}
                onClick={() => {
                  setSelectedApprovalIdea(project);
                  setApprovalRemarks('');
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
                    Pending Principal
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
                <p className="text-xs text-muted mt-1">No pending ideas await your final approval.</p>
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
                        {selectedApprovalIdea.remarks.map((rmk: any, idx: number) => (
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
                      Principal Remarks <span className="text-muted font-normal">(Optional for approval)</span>
                    </label>
                    <textarea
                      value={approvalRemarks}
                      onChange={(e) => setApprovalRemarks(e.target.value)}
                      placeholder="Provide final feedback or conditions..."
                      className="form-input min-h-[100px] py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      disabled={approvalLoading}
                      onClick={() => handleReview('super_admin_rejected')}
                      className="flex-1 py-2.5 px-4 bg-white border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <span>Reject Idea</span>
                    </button>
                    <button
                      disabled={approvalLoading}
                      onClick={() => handleReview('published')}
                      className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Final Publish</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-12 text-center text-slate-500 flex flex-col items-center">
                <ClipboardList className="w-8 h-8 mb-3 text-slate-400" />
                <p className="text-sm font-semibold">Select a project to review</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== COMPLETED PROJECTS TAB ==================== */}
      {activeTab === 'completed' && (
        <div className="space-y-4">
          {completedProjects.length === 0 ? (
            <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm">
              <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground">No Completed Projects</h3>
              <p className="text-sm text-muted mt-1">Projects will appear here when group admins or HODs mark them as completed.</p>
            </div>
          ) : (
            completedProjects.map(group => (
              <div 
                key={group.id} 
                className="bg-white border border-border rounded-xl p-6 shadow-sm flex items-start justify-between gap-4 hover:border-slate-400 hover:shadow-md transition-all cursor-pointer"
                onClick={() => setViewingGroupId(group.id)}
              >
                <div>
                  <h3 className="font-bold text-slate-900 group-hover:text-primary transition-colors">{group.name}</h3>
                  <p className="text-xs text-muted mt-1 max-w-lg">{group.description || 'No description'}</p>
                  <div className="flex items-center gap-3 mt-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-100">
                      <CheckCircle2 className="w-3 h-3 mr-1" /> Completed
                    </span>
                    {group.department && (
                      <span className="text-[10px] font-mono text-muted bg-slate-100 px-2 py-0.5 rounded">
                        {(group.department as Department).code}
                      </span>
                    )}
                    <span className="text-[10px] text-primary hover:underline font-semibold flex items-center gap-1">
                      Inspect details &rarr;
                    </span>
                  </div>
                </div>
                <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                  {alreadySharedGroupIds.has(group.id) ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100">
                      <Trophy className="w-3 h-3" /> Shared
                    </span>
                  ) : (
                    <button
                      onClick={() => { setShareModalGroupId(group.id); setShareTitle(group.name); }}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-lg text-xs font-bold transition-all shadow-sm"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share University-Wide
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== SHARED ARCHIVE TAB ==================== */}
      {activeTab === 'shared' && (
        <div className="space-y-4">
          {sharedProjects.length === 0 ? (
            <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm">
              <Trophy className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground">No Shared Projects Yet</h3>
              <p className="text-sm text-muted mt-1">Review and share completed projects to make them visible university-wide.</p>
            </div>
          ) : (
            sharedProjects.map(sp => (
              <div 
                key={sp.id} 
                className="bg-white border border-border rounded-xl p-6 shadow-sm hover:border-slate-400 hover:shadow-md transition-all cursor-pointer"
                onClick={() => setViewingGroupId(sp.group_id)}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-900">{sp.title}</h3>
                    {sp.summary && <p className="text-xs text-muted mt-1 max-w-lg">{sp.summary}</p>}
                    <div className="flex items-center gap-3 mt-3 flex-wrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-purple-50 text-purple-700 border border-purple-100">
                        <Trophy className="w-3 h-3 mr-1" /> Shared
                      </span>
                      {sp.department && (
                        <span className="text-[10px] font-mono text-muted bg-slate-100 px-2 py-0.5 rounded">{sp.department.code}</span>
                      )}
                      <span className="text-[10px] text-muted">Shared {new Date(sp.shared_at).toLocaleDateString()}</span>
                      <span className="text-[10px] text-primary hover:underline font-semibold flex items-center gap-1">
                        Inspect details &rarr;
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== AUDIT LOG TAB ==================== */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          {auditLogs.length === 0 ? (
            <div className="p-12 text-center">
              <History className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground">No Audit Entries</h3>
              <p className="text-sm text-muted mt-1">Administrative actions will be logged here.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {auditLogs.map(log => (
                <div key={log.id} className="px-6 py-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${log.action.includes('promote') ? 'bg-indigo-500' :
                          log.action.includes('demote') ? 'bg-red-500' :
                            log.action.includes('share') ? 'bg-purple-500' :
                              log.action.includes('complete') ? 'bg-emerald-500' :
                                'bg-slate-500'
                        }`}>
                        {log.action.includes('promote') ? <TrendingDown className="w-4 h-4 rotate-180" /> :
                          log.action.includes('demote') ? <TrendingDown className="w-4 h-4" /> :
                            log.action.includes('share') ? <Share2 className="w-4 h-4" /> :
                              <BarChart3 className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {log.actor?.full_name || 'System'}{' '}
                          <span className="font-normal text-muted">
                            {log.action.replace(/_/g, ' ')}
                          </span>
                        </p>
                        <p className="text-[10px] text-muted font-mono">
                          {log.target_type}:{log.target_id.substring(0, 8)}…
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] text-muted whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== SHARE PROJECT MODAL ==================== */}
      {shareModalGroupId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4 animate-fade-in">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Share2 className="w-5 h-5 text-primary" />
              Share Project University-Wide
            </h2>
            <p className="text-xs text-muted">
              This will make the project, its ideas, assets, and team members visible to all university users on the Archive page.
              Group messages will be archived for audit purposes.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Project Title</label>
                <input
                  type="text"
                  value={shareTitle}
                  onChange={e => setShareTitle(e.target.value)}
                  className="form-input"
                  placeholder="Enter project title for the archive..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Summary (optional)</label>
                <textarea
                  value={shareSummary}
                  onChange={e => setShareSummary(e.target.value)}
                  className="form-input min-h-[80px]"
                  placeholder="Brief description for the university archive..."
                />
              </div>
            </div>
            <div className="flex items-center gap-3 justify-end pt-2">
              <button
                onClick={() => { setShareModalGroupId(null); setShareTitle(''); setShareSummary(''); }}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleShareProject}
                disabled={shareLoading || !shareTitle.trim()}
                className="btn-primary text-xs gap-1.5"
              >
                {shareLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                Share University-Wide
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ==================== CREATE HOD MODAL ==================== */}
      {showAddHodModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <form
            onSubmit={handleCreateHod}
            className="bg-white border border-border rounded-2xl p-6 w-full max-w-md shadow-xl space-y-4 animate-scale-up"
          >
            <div>
              <h2 className="text-base font-bold text-slate-905 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                Create Head of Department (HOD)
              </h2>
              <p className="text-xs text-muted mt-1">
                Register a new Head of Department manually. This will generate an active user profile and bypass verification requirements.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={hodFullName}
                  onChange={e => setHodFullName(e.target.value)}
                  className="form-input"
                  placeholder="e.g. Dr. John Doe"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={hodUsername}
                  onChange={e => setHodUsername(e.target.value)}
                  className="form-input"
                  placeholder="e.g. johndoe"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={hodEmail}
                  onChange={e => setHodEmail(e.target.value)}
                  className="form-input"
                  placeholder="e.g. johndoe@university.edu"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={hodPassword}
                  onChange={e => setHodPassword(e.target.value)}
                  className="form-input"
                  placeholder="At least 6 characters"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Department Assigned</label>
                <select
                  required
                  value={hodDeptId}
                  onChange={e => setHodDeptId(e.target.value)}
                  className="form-input bg-white"
                >
                  <option value="">Select a department...</option>
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3 justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddHodModal(false);
                  setHodEmail('');
                  setHodPassword('');
                  setHodFullName('');
                  setHodUsername('');
                  setHodDeptId('');
                }}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingHod}
                className="btn-primary text-xs gap-1.5"
              >
                {creatingHod ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Create Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== PROJECT DETAIL & AUDIT MODAL ==================== */}
      {viewingGroupId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto flex flex-col animate-scale-up">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-indigo-600" />
                  <span>Audit Inspection Console</span>
                </h2>
                <p className="text-[11px] text-slate-500">Comprehensive review of group activities, student identities, assets, and communications.</p>
              </div>
              <button 
                onClick={() => setViewingGroupId(null)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold bg-slate-200/50 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-all"
              >
                Close Console
              </button>
            </div>

            {loadingGroupDetail ? (
              <div className="p-12 flex flex-col items-center justify-center space-y-3">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <p className="text-xs text-muted">Compiling audit data...</p>
              </div>
            ) : viewingGroupDetail ? (
              <div className="p-6 space-y-6">
                
                {/* Section 1: Project Overview */}
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-50 border border-indigo-100 text-indigo-700">
                    {viewingGroupDetail.group.status === 'completed' ? 'Completed Project' : 'Active Project'}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-955 tracking-tight">{viewingGroupDetail.group.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{viewingGroupDetail.group.description || 'No description provided.'}</p>
                  
                  {/* Department & HOD Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200/70 text-xs">
                    <div>
                      <span className="font-semibold text-slate-500 block mb-0.5">Department Name</span>
                      <span className="text-slate-900 font-medium">{viewingGroupDetail.group.department?.name || 'No department'}</span>
                      <span className="ml-1.5 font-mono text-[10px] bg-slate-200/70 text-slate-700 px-1.5 py-0.5 rounded">
                        {viewingGroupDetail.group.department?.code || 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500 block mb-0.5">Department HOD (Auditor)</span>
                      {viewingGroupDetail.hod ? (
                        <span className="text-indigo-700 font-semibold bg-indigo-50 border border-indigo-100/50 px-2.5 py-0.5 rounded-full inline-block">
                          {viewingGroupDetail.hod.full_name} (@{viewingGroupDetail.hod.username})
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">No HOD assigned to this department</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section 2: Group Members (with student metadata) */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-500" />
                    <span>Group Members ({viewingGroupDetail.members.length})</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {viewingGroupDetail.members.map((m: any) => (
                      <div key={m.profile_id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-bold text-slate-905">
                              {m.profile?.first_name 
                                ? `${m.profile.first_name} ${m.profile.middle_name ? m.profile.middle_name + ' ' : ''}${m.profile.last_name || ''}`
                                : (m.profile?.full_name || 'Group Member')}
                            </p>
                            <p className="text-xs text-muted">@{m.profile?.username}</p>
                          </div>
                          <span className={`px-2 py-0.5 text-[9px] font-bold uppercase rounded-full ${
                            m.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {m.role === 'admin' ? 'Team Lead' : 'Member'}
                          </span>
                        </div>

                        {/* Student details display */}
                        {m.profile?.usn ? (
                          <div className="text-[11px] text-slate-600 space-y-1 bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                            <div className="flex items-center gap-1">
                              <span className="font-semibold text-slate-700">USN:</span> 
                              <span className="font-mono text-primary font-bold">{m.profile.usn}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div><span className="font-semibold text-slate-700">Semester:</span> {m.profile.semester || 'N/A'}</div>
                              <div><span className="font-semibold text-slate-700">Batch:</span> {m.profile.batch || 'N/A'}</div>
                            </div>
                            <div><span className="font-semibold text-slate-700">Course Year:</span> {m.profile.course_year || 'N/A'}</div>
                            <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" /> <span>{m.profile.mobile_number || 'N/A'}</span></div>
                            <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-150/40 mt-1">
                              <div>{m.profile.college_name || 'Sir MVIT'}</div>
                              <div className="text-[9px]">{m.profile.university || 'VTU'}</div>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">No detailed student identification profile found.</p>
                        )}
                      </div>
                    ))}
                    {viewingGroupDetail.members.length === 0 && (
                      <p className="text-xs text-muted col-span-2">No group members registered.</p>
                    )}
                  </div>
                </div>

                {/* Section 3: Ideas & Submissions */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-amber-500" />
                    <span>Project Ideas & Proposals ({viewingGroupDetail.ideas.length})</span>
                  </h4>
                  <div className="space-y-3">
                    {viewingGroupDetail.ideas.map((idea: any) => (
                      <div key={idea.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
                        <div className="flex items-center justify-between">
                          <h5 className="font-bold text-slate-900 text-sm">{idea.title}</h5>
                          <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${
                            idea.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'
                          }`}>{idea.status}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{idea.description}</p>
                        {idea.content && <p className="text-xs text-slate-500 bg-slate-50 border border-slate-100 p-2.5 rounded-lg whitespace-pre-wrap">{idea.content}</p>}
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5">
                          <span>By {idea.author?.full_name || 'Unknown'}</span>
                          <span>Submitted {new Date(idea.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                    {viewingGroupDetail.ideas.length === 0 && (
                      <p className="text-xs text-muted">No ideas linked to this group.</p>
                    )}
                  </div>
                </div>

                {/* Section 4: Assets & Documents */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-500" />
                    <span>Project Assets & Documents ({viewingGroupDetail.assets.length})</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {viewingGroupDetail.assets.map((asset: any) => (
                      <div key={asset.id} className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-slate-900 truncate max-w-[200px]">{asset.name}</p>
                          <p className="text-[10px] text-muted capitalize">{asset.category?.replace('_', ' ')} · {asset.file_type}</p>
                        </div>
                        <a 
                          href={asset.s3_url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="btn-secondary text-[10px] px-2.5 py-1"
                        >
                          Download/View
                        </a>
                      </div>
                    ))}
                    {viewingGroupDetail.assets.length === 0 && (
                      <p className="text-xs text-muted col-span-2">No assets attached to this project.</p>
                    )}
                  </div>
                </div>

                {/* Section 5: Group Chats & Communications History */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <ClipboardList className="w-4 h-4 text-sky-500" />
                    <span>Group Messages History Log ({viewingGroupDetail.messages.length})</span>
                  </h4>
                  <div className="bg-slate-50 border border-slate-150 rounded-xl p-4">
                    <div className="max-h-[300px] overflow-y-auto space-y-3 divide-y divide-slate-100">
                      {viewingGroupDetail.messages.map((msg: any, i: number) => (
                        <div key={msg.id} className={`pt-2 ${i === 0 ? 'pt-0' : ''}`}>
                          <div className="flex items-center justify-between text-[10px] mb-1">
                            <span className="font-bold text-slate-700">
                              {msg.sender?.full_name || 'Unknown Sender'} &rarr; {msg.receiver?.full_name || 'Unknown Receiver'}
                            </span>
                            <span className="text-slate-400">{new Date(msg.created_at).toLocaleString()}</span>
                          </div>
                          <p className="text-xs text-slate-600 bg-white border border-slate-100 rounded-lg p-2">{msg.content}</p>
                        </div>
                      ))}
                      {viewingGroupDetail.messages.length === 0 && (
                        <p className="text-xs text-muted text-center py-6">No communication records captured in group chats.</p>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              <div className="p-12 text-center text-muted text-xs">Failed to load audit information.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
