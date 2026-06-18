import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import type { Idea, Profile } from '../types';
import { BookOpen, Check, X, ClipboardCheck, Users, Briefcase, RefreshCw, Send, UserCircle2 } from 'lucide-react';

type FacultyTab = 'reviews' | 'projects' | 'students';

export const FacultyDashboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const { addToast } = useNotifications();
  
  const [activeTab, setActiveTab] = useState<FacultyTab>('reviews');
  const [projects, setProjects] = useState<Idea[]>([]);
  const [allMentoredProjects, setAllMentoredProjects] = useState<Idea[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedProject, setSelectedProject] = useState<Idea | null>(null);
  const [remarks, setRemarks] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const fetchDashboardData = async () => {
    if (!user || !profile?.department_id) return;
    try {
      setLoading(true);
      
      // 1. Fetch pending reviews
      const { data: reviewData, error: rError } = await supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)')
        .eq('faculty_id', user.id)
        .eq('status', 'pending_faculty')
        .order('created_at', { ascending: false });
      if (rError) throw rError;
      setProjects(reviewData as Idea[]);

      // 2. Fetch all mentored projects (excluding just pending_faculty)
      const { data: mentoredData, error: mError } = await supabase
        .from('ideas')
        .select('*, author:profiles!ideas_author_id_fkey(*), group:groups(*)')
        .eq('faculty_id', user.id)
        .neq('status', 'pending_faculty')
        .order('created_at', { ascending: false });
      if (mError) throw mError;
      setAllMentoredProjects(mentoredData as Idea[]);

      // 3. Fetch student directory
      const { data: studentData, error: sError } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'member')
        .eq('department_id', profile.department_id)
        .order('full_name', { ascending: true });
      if (sError) throw sError;
      setStudents(studentData as Profile[]);

    } catch (err) {
      console.error('Error fetching faculty dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user, profile]);

  const handleReview = async (status: 'faculty_approved' | 'faculty_rejected') => {
    if (!selectedProject || !user) return;
    if (!remarks.trim()) {
      addToast('Remarks are required for review.', 'error');
      return;
    }

    try {
      setActionLoading(true);
      
      const newRemark = {
        role: 'Faculty',
        reviewer_id: user.id,
        content: remarks,
        timestamp: new Date().toISOString(),
        status: status === 'faculty_approved' ? 'Approved' : 'Rejected'
      };

      const updatedRemarks = [...(selectedProject.remarks || []), newRemark];
      const nextStatus = status === 'faculty_approved' ? 'pending_hod' : 'faculty_rejected';

      const { error } = await supabase
        .from('ideas')
        .update({ 
          status: nextStatus,
          remarks: updatedRemarks as any
        })
        .eq('id', selectedProject.id);

      if (error) throw error;
      
      addToast(`Project ${status === 'faculty_approved' ? 'approved and forwarded to HOD' : 'rejected'}.`, 'success');
      setSelectedProject(null);
      setRemarks('');
      await fetchDashboardData();
    } catch (err: any) {
      console.error('Error reviewing project:', err);
      addToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const markCompletedAndForwardToHOD = async (ideaId: string) => {
    if (!user) return;
    try {
      setActionLoading(true);
      const newRemark = {
        role: 'Faculty',
        reviewer_id: user.id,
        content: 'Project completed under faculty supervision. Forwarding to HOD for final department review.',
        timestamp: new Date().toISOString(),
        status: 'Completed & Forwarded'
      };
      
      const targetProject = allMentoredProjects.find(p => p.id === ideaId);
      const updatedRemarks = [...(targetProject?.remarks || []), newRemark];

      const { error } = await supabase
        .from('ideas')
        .update({ 
          status: 'pending_hod',
          remarks: updatedRemarks as any
        })
        .eq('id', ideaId);

      if (error) throw error;
      addToast('Project forwarded to HOD successfully.', 'success');
      await fetchDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Failed to forward project', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const tabs: { id: FacultyTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'reviews', label: 'Pending Reviews', icon: <ClipboardCheck className="w-4 h-4" />, count: projects.length },
    { id: 'projects', label: 'Mentored Projects', icon: <Briefcase className="w-4 h-4" />, count: allMentoredProjects.length },
    { id: 'students', label: 'Student Directory', icon: <Users className="w-4 h-4" />, count: students.length },
  ];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 leading-tight">Faculty Dashboard</h1>
            <p className="text-sm text-muted mt-1">Manage your students, review project proposals, and track ongoing research.</p>
          </div>
        </div>
        <button onClick={fetchDashboardData} className="btn-secondary gap-2 self-start sm:self-center">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.icon} {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className={`${activeTab === tab.id ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'} text-[10px] font-bold px-1.5 py-0.5 rounded-full`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ==================== REVIEWS TAB ==================== */}
      {activeTab === 'reviews' && (
        projects.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-2">Needs Your Approval ({projects.length})</h2>
              {projects.map(project => (
                <div 
                  key={project.id}
                  onClick={() => setSelectedProject(project)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedProject?.id === project.id 
                      ? 'border-indigo-500 bg-indigo-50/50 shadow-sm' 
                      : 'border-border bg-white hover:border-indigo-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-slate-900">{project.title}</h3>
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                      Review Required
                    </span>
                  </div>
                  <p className="text-xs text-muted line-clamp-2">{project.description}</p>
                  <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
                    <span>By: {project.author?.full_name || project.author?.username}</span>
                    {project.group && (
                      <>
                        <span>•</span>
                        <span>Team: {project.group.name}</span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div>
              {selectedProject ? (
                <div className="bg-white border border-border rounded-xl shadow-sm sticky top-24 overflow-hidden">
                  <div className="p-6 border-b border-border bg-slate-50">
                    <h2 className="text-lg font-bold text-slate-900">{selectedProject.title}</h2>
                    <p className="text-xs text-slate-600 mt-2 whitespace-pre-wrap">{selectedProject.content}</p>
                  </div>
                  <div className="p-6 space-y-4 bg-white">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                        Review Remarks <span className="text-red-500">*</span>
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
                        onClick={() => handleReview('faculty_rejected')}
                        className="flex-1 py-2.5 px-4 bg-white border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        <span>Reject Project</span>
                      </button>
                      <button
                        disabled={actionLoading}
                        onClick={() => handleReview('faculty_approved')}
                        className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        <span>Approve & Forward to HOD</span>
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
        ) : (
          <div className="bg-white border border-border rounded-xl p-12 text-center max-w-lg mx-auto shadow-sm">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
              <Check className="w-8 h-8 text-emerald-500" />
            </div>
            <h3 className="text-base font-bold text-slate-900">All Caught Up!</h3>
            <p className="text-xs text-muted mt-2">There are currently no pending projects waiting for your review.</p>
          </div>
        )
      )}

      {/* ==================== MENTORED PROJECTS TAB ==================== */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4">Ongoing & Completed Projects</h2>
          {allMentoredProjects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {allMentoredProjects.map((project) => (
                <div key={project.id} className="bg-white border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col h-full">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-bold text-slate-900 line-clamp-2 leading-tight">{project.title}</h3>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap ml-2 ${
                      project.status.includes('approved') ? 'bg-emerald-100 text-emerald-800' :
                      project.status.includes('rejected') ? 'bg-red-100 text-red-800' :
                      project.status === 'completed' ? 'bg-indigo-100 text-indigo-800' :
                      project.status === 'pending_hod' ? 'bg-blue-100 text-blue-800' :
                      'bg-slate-100 text-slate-800'
                    }`}>
                      {project.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-4 line-clamp-3 flex-grow">{project.description}</p>
                  
                  <div className="mt-auto space-y-3">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 border-t border-border pt-3">
                      <span className="flex items-center gap-1"><UserCircle2 className="w-3.5 h-3.5"/> {project.author?.full_name || project.author?.username}</span>
                      {project.group && <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5"/> {project.group.name}</span>}
                    </div>
                    
                    {/* Forward Action Button */}
                    {(project.status === 'faculty_approved' || project.status === 'completed' || project.status === 'published' || project.status === 'draft') && (
                      <button
                        onClick={() => markCompletedAndForwardToHOD(project.id)}
                        disabled={actionLoading}
                        className="w-full btn-secondary text-xs py-2 justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Complete & Forward to HOD</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-12 text-center text-slate-500">
              <Briefcase className="w-8 h-8 mb-3 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold">No mentored projects found</p>
            </div>
          )}
        </div>
      )}

      {/* ==================== STUDENT DIRECTORY TAB ==================== */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4">Department Students</h2>
          {students.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {students.map(student => (
                <div key={student.id} className="bg-white border border-border rounded-xl p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center font-bold text-sm">
                    {(student.full_name || student.username || 'S').charAt(0).toUpperCase()}
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-bold text-sm text-slate-900 truncate">{student.full_name || 'Anonymous'}</p>
                    <p className="text-xs text-slate-500 truncate">@{student.username}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-12 text-center text-slate-500">
              <Users className="w-8 h-8 mb-3 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold">No students registered in your department yet.</p>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
export default FacultyDashboardPage;
