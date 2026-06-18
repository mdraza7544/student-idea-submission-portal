import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { supabase } from '../lib/supabase';
import { uploadFile } from '../lib/storage';
import {
  User, Mail, Shield, Calendar, Edit3, Save, Lock, Eye, EyeOff,
  Camera, Lightbulb, Users, FolderOpen, Loader2,
  Building, Smartphone, Hash, BookOpen,
  // Admin-specific icons
  ShieldCheck, Briefcase, Clock, Activity, MessageSquare,
  Bell, BarChart3, Server, ArrowRight,
  CheckCircle2, Layers, GraduationCap
} from 'lucide-react';

type ProfileTab = 'about' | 'edit' | 'security';

interface AdminStats {
  departmentsCount: number;
  hodsCount: number;
  studentsCount: number;
  groupsCount: number;
  assetsCount: number;
  messagesCount: number;
  notificationsCount: number;
}

export const ProfilePage: React.FC = () => {
  const { user, profile, refreshProfile, isSuperAdmin, isHod } = useAuth();
  const { addToast } = useNotifications();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ProfileTab>('about');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form States
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  // Username availability in edit
  const [editUsernameStatus, setEditUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  // Email & Mobile update states
  const [newEmail, setNewEmail] = useState('');
  const [emailUpdateSent, setEmailUpdateSent] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [newMobile, setNewMobile] = useState('');
  const [editMobileStatus, setEditMobileStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [updatingMobile, setUpdatingMobile] = useState(false);

  // Password Update States
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [sendingResetEmail, setSendingResetEmail] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);

  // Stats States
  const [stats, setStats] = useState({
    ideasCount: 0,
    groupsCount: 0,
    assetsCount: 0
  });

  // Admin Stats
  const [adminStats, setAdminStats] = useState<AdminStats>({
    departmentsCount: 0, hodsCount: 0, studentsCount: 0,
    groupsCount: 0, assetsCount: 0, messagesCount: 0, notificationsCount: 0
  });

  const fetchAdminStats = useCallback(async () => {
    if (!user || (!isSuperAdmin && !isHod)) return;
    try {
      const queries = await Promise.all([
        supabase.from('departments').select('*', { count: 'exact', head: true }),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'hod'),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'member'),
        supabase.from('groups').select('*', { count: 'exact', head: true }),
        supabase.from('assets').select('*', { count: 'exact', head: true }),
        supabase.from('messages').select('*', { count: 'exact', head: true }),
        supabase.from('notifications').select('*', { count: 'exact', head: true }),
      ]);
      setAdminStats({
        departmentsCount: queries[0].count || 0,
        hodsCount: queries[1].count || 0,
        studentsCount: queries[2].count || 0,
        groupsCount: queries[3].count || 0,
        assetsCount: queries[4].count || 0,
        messagesCount: queries[5].count || 0,
        notificationsCount: queries[6].count || 0,
      });
    } catch (err) {
      console.error('Error fetching admin stats:', err);
    }
  }, [user, isSuperAdmin, isHod]);

  const fetchProfileStats = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);

      // Super Admin sees system-wide totals; others see personal stats
      const ideasQuery = supabase.from('ideas').select('*', { count: 'exact', head: true });
      const groupsQuery = supabase.from('group_members').select('*', { count: 'exact', head: true });
      const assetsQuery = supabase.from('assets').select('*', { count: 'exact', head: true });

      const { count: ideasCount } = isSuperAdmin ? await ideasQuery : await ideasQuery.eq('author_id', user.id);
      const { count: groupsCount } = isSuperAdmin ? await groupsQuery : await groupsQuery.eq('profile_id', user.id);
      const { count: assetsCount } = isSuperAdmin ? await assetsQuery : await assetsQuery.eq('uploader_id', user.id);

      setStats({
        ideasCount: ideasCount || 0,
        groupsCount: groupsCount || 0,
        assetsCount: assetsCount || 0
      });
    } catch (err: any) {
      console.error('Error fetching stats:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isSuperAdmin]);

  // Check username availability in edit (debounced)
  useEffect(() => {
    if (!username || username === profile?.username) {
      setEditUsernameStatus('idle');
      return;
    }
    const timer = setTimeout(async () => {
      if (!/^[a-zA-Z0-9_]+$/.test(username) || username.length < 3) {
        setEditUsernameStatus('idle');
        return;
      }
      setEditUsernameStatus('checking');
      try {
        const { data } = await supabase
          .from('profiles')
          .select('id')
          .eq('username', username.trim().toLowerCase())
          .neq('id', user?.id || '')
          .maybeSingle();
        setEditUsernameStatus(data ? 'taken' : 'available');
      } catch { setEditUsernameStatus('idle'); }
    }, 500);
    return () => clearTimeout(timer);
  }, [username, profile?.username, user?.id]);

  // Check mobile availability in edit (debounced)
  useEffect(() => {
    if (!newMobile || newMobile === profile?.mobile_number) {
      setEditMobileStatus('idle');
      return;
    }
    const timer = setTimeout(async () => {
      if (!/^\+?\d{10,12}$/.test(newMobile)) {
        setEditMobileStatus('idle');
        return;
      }
      setEditMobileStatus('checking');
      try {
        const { data } = await supabase
          .from('profiles')
          .select('id')
          .eq('mobile_number', newMobile.trim())
          .neq('id', user?.id || '')
          .maybeSingle();
        setEditMobileStatus(data ? 'taken' : 'available');
      } catch { setEditMobileStatus('idle'); }
    }, 500);
    return () => clearTimeout(timer);
  }, [newMobile, profile?.mobile_number, user?.id]);

  useEffect(() => {
    if (profile) {
      setFirstName(profile.first_name || '');
      setMiddleName(profile.middle_name || '');
      setLastName(profile.last_name || '');
      setFullName(profile.full_name || '');
      setUsername(profile.username || '');
      setBio(profile.bio || '');
      setAvatarUrl(profile.avatar_url || '');
      setNewMobile(profile.mobile_number || '');
    }
    fetchProfileStats();
    fetchAdminStats();
  }, [profile, fetchProfileStats, fetchAdminStats]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (editUsernameStatus === 'taken') {
      addToast('Username is already taken. Choose another one.', 'error');
      return;
    }

    try {
      setSaving(true);
      const computedFullName = [firstName, middleName, lastName].filter(Boolean).join(' ');
      const { error } = await supabase
        .from('profiles')
        .update({
          first_name: firstName,
          middle_name: middleName || null,
          last_name: lastName,
          full_name: computedFullName || fullName,
          username: username,
          bio: bio,
          avatar_url: avatarUrl
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      addToast('Profile updated successfully!', 'success');
      setActiveTab('about');
    } catch (err: any) {
      addToast(err.message || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEmail = async () => {
    if (!newEmail || newEmail === user?.email) return;
    try {
      setUpdatingEmail(true);
      const { error } = await supabase.auth.updateUser({ email: newEmail });
      if (error) throw error;
      setEmailUpdateSent(true);
      addToast('Verification email sent to both old and new addresses. Please confirm.', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to send verification email.', 'error');
    } finally {
      setUpdatingEmail(false);
    }
  };

  const handleUpdateMobile = async () => {
    if (!user || !newMobile || newMobile === profile?.mobile_number) return;
    if (editMobileStatus === 'taken') {
      addToast('This mobile number is already registered.', 'error');
      return;
    }
    try {
      setUpdatingMobile(true);
      const { error } = await supabase
        .from('profiles')
        .update({ mobile_number: newMobile.trim() })
        .eq('id', user.id);
      if (error) throw error;
      await refreshProfile();
      addToast('Mobile number updated successfully!', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to update mobile number.', 'error');
    } finally {
      setUpdatingMobile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    try {
      setUploading(true);
      const { url } = await uploadFile(file, user.id);
      
      // Update local and remote avatar url
      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: url })
        .eq('id', user.id);

      if (error) throw error;

      setAvatarUrl(url);
      await refreshProfile();
      addToast('Avatar uploaded and updated!', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to upload avatar.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleFormAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    try {
      setUploading(true);
      const { url } = await uploadFile(file, user.id);
      setAvatarUrl(url);
      addToast('Image uploaded successfully! Save changes to apply.', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to upload image.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword.trim()) {
      addToast('Please enter your current password.', 'error');
      return;
    }
    if (newPassword.length < 6) {
      addToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast('New passwords do not match.', 'error');
      return;
    }
    if (oldPassword === newPassword) {
      addToast('New password must be different from the old password.', 'error');
      return;
    }

    try {
      setUpdatingPassword(true);

      // Step 1: Verify old password by signing in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user?.email || '',
        password: oldPassword,
      });

      if (signInError) {
        addToast('Current password is incorrect. Please try again.', 'error');
        return;
      }

      // Step 2: Update to new password
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      addToast('Password updated successfully!', 'success');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      addToast(err.message || 'Failed to update password.', 'error');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleForgotOldPassword = async () => {
    if (!user?.email) {
      addToast('No email address found. Please contact your administrator.', 'error');
      return;
    }
    try {
      setSendingResetEmail(true);
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setResetEmailSent(true);
      addToast(`Password reset link sent to ${user.email}`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to send reset email.', 'error');
    } finally {
      setSendingResetEmail(false);
    }
  };

  const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Premium Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-8 relative overflow-hidden border border-slate-800 shadow-md">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col md:flex-row items-center gap-6">
            {/* Avatar block */}
            <div className="relative group">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={profile?.full_name || 'Avatar'}
                  className="w-24 h-24 rounded-full object-cover border-4 border-slate-800 shadow-lg"
                />
              ) : (
                <div className="w-24 h-24 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-full flex items-center justify-center font-extrabold text-2xl border-4 border-slate-800 shadow-lg">
                  {getInitials(profile?.full_name || profile?.username)}
                </div>
              )}
              <label className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                {uploading ? (
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                ) : (
                  <Camera className="w-6 h-6 text-white" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>

            <div className="text-center md:text-left space-y-1">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <h1 className="text-2xl font-bold tracking-tight">
                  {profile?.full_name || 'Student Member'}
                </h1>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                  profile?.role === 'super_admin' ? 'bg-red-500/20 text-red-300' : 
                  profile?.role === 'hod' ? 'bg-purple-500/20 text-purple-300' : 
                  'bg-indigo-500/20 text-indigo-300'
                }`}>
                  <Shield className="w-3.5 h-3.5" />
                  {profile?.role?.replace('_', ' ') || 'Member'}
                </span>
              </div>
              <p className="text-slate-400 text-sm">@{profile?.username || 'username'}</p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-slate-400 mt-2">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  {user?.email}
                </span>
                {profile?.department?.name && (
                  <span className="flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5" />
                    {profile.department.name}
                  </span>
                )}
                {profile?.usn && (
                  <span className="flex items-center gap-1.5 font-mono uppercase">
                    <Hash className="w-3.5 h-3.5" />
                    {profile.usn}
                  </span>
                )}
                {profile?.updated_at && (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Updated {new Date(profile.updated_at).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Layout */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Navigation Sidebar */}
        <div className="space-y-1 bg-white border border-border rounded-xl p-3 shadow-sm h-fit">
          <button
            onClick={() => setActiveTab('about')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'about'
                ? 'bg-slate-100 text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <User className="w-4 h-4" /> About Profile
          </button>
          <button
            onClick={() => setActiveTab('edit')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'edit'
                ? 'bg-slate-100 text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Edit3 className="w-4 h-4" /> Edit Profile
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'security'
                ? 'bg-slate-100 text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Lock className="w-4 h-4" /> Security Settings
          </button>
        </div>

        {/* Tab Content Area */}
        <div className="md:col-span-3">
          {/* ================= ABOUT TAB ================= */}
          {activeTab === 'about' && (
            <div className="space-y-6">
              {/* Profile statistics cards */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white border border-border rounded-xl p-5 shadow-sm text-center hover:shadow-md transition-shadow">
                  <div className="w-9 h-9 bg-amber-50 rounded-lg flex items-center justify-center mx-auto mb-2 text-amber-500">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <p className="text-xl font-bold text-foreground">{loading ? '—' : stats.ideasCount}</p>
                  <p className="text-[10px] font-bold text-muted uppercase tracking-wider mt-1">{isSuperAdmin ? 'Total Ideas' : 'Submitted Ideas'}</p>
                </div>
                <div className="bg-white border border-border rounded-xl p-5 shadow-sm text-center hover:shadow-md transition-shadow">
                  <div className="w-9 h-9 bg-emerald-50 rounded-lg flex items-center justify-center mx-auto mb-2 text-emerald-500">
                    <Users className="w-5 h-5" />
                  </div>
                  <p className="text-xl font-bold text-foreground">{loading ? '—' : stats.groupsCount}</p>
                  <p className="text-[10px] font-bold text-muted uppercase tracking-wider mt-1">{isSuperAdmin ? 'Total Groups' : 'Joined Groups'}</p>
                </div>
                <div className="bg-white border border-border rounded-xl p-5 shadow-sm text-center hover:shadow-md transition-shadow">
                  <div className="w-9 h-9 bg-sky-50 rounded-lg flex items-center justify-center mx-auto mb-2 text-sky-500">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <p className="text-xl font-bold text-foreground">{loading ? '—' : stats.assetsCount}</p>
                  <p className="text-[10px] font-bold text-muted uppercase tracking-wider mt-1">Uploaded Assets</p>
                </div>
              </div>

              {/* Bio Detail Card */}
              <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Biography & Description</h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {profile?.bio || (isSuperAdmin
                    ? "No biography provided. Describe your administrative vision and institutional goals."
                    : "No biography provided. Tell other students about your research interests and projects!")}
                </p>
              </div>

              {/* ===== ROLE-BASED SECTION ===== */}

              {/* --- SUPER ADMIN: Administrative & System Information --- */}
              {isSuperAdmin && (
                <>
                  {/* Administrative Information */}
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-red-500" /> Administrative Information
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {[
                        { icon: Briefcase, label: 'Designation', value: 'Principal', color: 'text-red-500' },
                        { icon: ShieldCheck, label: 'System Role', value: 'Super Admin', color: 'text-red-500' },
                        { icon: Mail, label: 'Office Email', value: user?.email || 'N/A', color: 'text-indigo-500' },
                        { icon: Smartphone, label: 'Contact Number', value: profile?.mobile_number || 'Not Provided', color: 'text-indigo-500' },
                        { icon: Calendar, label: 'Account Created', value: user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A', color: 'text-emerald-500' },
                        { icon: Clock, label: 'Last Sign-In', value: user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A', color: 'text-emerald-500' },
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 hover:bg-slate-100/60 transition-colors">
                          <item.icon className={`w-5 h-5 ${item.color} mt-0.5 flex-shrink-0`} />
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">{item.label}</span>
                            <span className="text-sm font-bold text-slate-800">{item.value}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Institution Management Statistics */}
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-indigo-500" /> Institution Management Statistics
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-2">
                      {[
                        { icon: Layers, label: 'Total Departments', value: adminStats.departmentsCount, bg: 'bg-indigo-50', color: 'text-indigo-600', border: 'border-indigo-100', path: '/super-admin' },
                        { icon: ShieldCheck, label: 'HODs Assigned', value: adminStats.hodsCount, bg: 'bg-purple-50', color: 'text-purple-600', border: 'border-purple-100', path: '/super-admin' },
                        { icon: GraduationCap, label: 'Registered Students', value: adminStats.studentsCount, bg: 'bg-emerald-50', color: 'text-emerald-600', border: 'border-emerald-100', path: '/super-admin' },
                        { icon: Users, label: 'Active Groups', value: adminStats.groupsCount, bg: 'bg-sky-50', color: 'text-sky-600', border: 'border-sky-100', path: '/groups' },
                        { icon: FolderOpen, label: 'Uploaded Assets', value: adminStats.assetsCount, bg: 'bg-amber-50', color: 'text-amber-600', border: 'border-amber-100', path: '/assets' },
                        { icon: Lightbulb, label: 'Total Ideas', value: stats.ideasCount, bg: 'bg-rose-50', color: 'text-rose-600', border: 'border-rose-100', path: '/feed' },
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={() => navigate(item.path)}
                          className={`${item.bg} border ${item.border} rounded-xl p-4 text-center hover:shadow-md transition-all hover:scale-[1.03] cursor-pointer group active:scale-[0.97]`}
                        >
                          <item.icon className={`w-6 h-6 ${item.color} mx-auto mb-2 group-hover:scale-110 transition-transform`} />
                          <p className={`text-2xl font-extrabold ${item.color}`}>{item.value}</p>
                          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mt-1 group-hover:text-slate-700 transition-colors">{item.label}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* System Overview */}
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <Server className="w-4 h-4 text-emerald-500" /> System Overview
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {[
                        { icon: Activity, label: 'Platform Status', value: 'Active', color: 'text-emerald-500' },
                        { icon: FolderOpen, label: 'Total Uploaded Assets', value: String(adminStats.assetsCount), color: 'text-sky-500' },
                        { icon: MessageSquare, label: 'Messages Exchanged', value: String(adminStats.messagesCount), color: 'text-purple-500' },
                        { icon: Bell, label: 'Notifications Generated', value: String(adminStats.notificationsCount), color: 'text-amber-500' },
                        { icon: Server, label: 'System Version', value: 'v2.0.0', color: 'text-slate-500' },
                        { icon: Clock, label: 'Last System Activity', value: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), color: 'text-slate-500' },
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 hover:bg-slate-100/60 transition-colors">
                          <item.icon className={`w-5 h-5 ${item.color} mt-0.5 flex-shrink-0`} />
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">{item.label}</span>
                            <span className="text-sm font-bold text-slate-800">{item.value}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Permissions Summary */}
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-500" /> Permissions Summary
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      {[
                        { label: 'Full Department Access', desc: 'View and manage all 28 departments', path: '/super-admin' },
                        { label: 'User Management Access', desc: 'Manage student and faculty profiles', path: '/super-admin' },
                        { label: 'HOD Creation Permission', desc: 'Promote and demote department HODs', path: '/super-admin' },
                        { label: 'Project Monitoring Permission', desc: 'Review and share completed projects', path: '/super-admin' },
                        { label: 'Analytics Access', desc: 'View system-wide statistics and audit logs', path: '/super-admin' },
                        { label: 'System Configuration Access', desc: 'Full administrative configuration rights', path: '/super-admin' },
                      ].map((perm, idx) => (
                        <button
                          key={idx}
                          onClick={() => navigate(perm.path)}
                          className="flex items-start gap-3 p-3 bg-emerald-50/50 rounded-lg border border-emerald-100 hover:bg-emerald-100/80 hover:border-emerald-200 hover:shadow-sm transition-all cursor-pointer text-left group active:scale-[0.98]"
                        >
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="text-xs font-bold text-slate-800 block">{perm.label}</span>
                            <span className="text-[10px] text-slate-500">{perm.desc}</span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* --- HOD: Department Administration Information --- */}
              {isHod && (
                <>
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-purple-500" /> Department Administration
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {[
                        { icon: Briefcase, label: 'Designation', value: 'Head of Department', color: 'text-purple-500' },
                        { icon: ShieldCheck, label: 'System Role', value: 'HOD', color: 'text-purple-500' },
                        { icon: Layers, label: 'Department', value: profile?.department?.name || 'Unassigned', color: 'text-indigo-500' },
                        { icon: Mail, label: 'Office Email', value: user?.email || 'N/A', color: 'text-indigo-500' },
                        { icon: Smartphone, label: 'Contact Number', value: profile?.mobile_number || 'Not Provided', color: 'text-indigo-500' },
                        { icon: Calendar, label: 'Account Created', value: user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A', color: 'text-emerald-500' },
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 hover:bg-slate-100/60 transition-colors">
                          <item.icon className={`w-5 h-5 ${item.color} mt-0.5 flex-shrink-0`} />
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">{item.label}</span>
                            <span className="text-sm font-bold text-slate-800">{item.value}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-500" /> HOD Permissions
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      {[
                        { label: 'Department Data Access', desc: 'View all department members and projects', path: '/admin' },
                        { label: 'Idea Moderation', desc: 'Review and moderate department ideas', path: '/admin' },
                        { label: 'Group Oversight', desc: 'Monitor department collaboration groups', path: '/groups' },
                        { label: 'Asset Management', desc: 'Manage department file uploads', path: '/assets' },
                      ].map((perm, idx) => (
                        <button
                          key={idx}
                          onClick={() => navigate(perm.path)}
                          className="flex items-start gap-3 p-3 bg-purple-50/50 rounded-lg border border-purple-100 hover:bg-purple-100/80 hover:border-purple-200 hover:shadow-sm transition-all cursor-pointer text-left group active:scale-[0.98]"
                        >
                          <CheckCircle2 className="w-5 h-5 text-purple-500 mt-0.5 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="text-xs font-bold text-slate-800 block">{perm.label}</span>
                            <span className="text-[10px] text-slate-500">{perm.desc}</span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-purple-400 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* --- FACULTY: Institutional Details --- */}
              {profile?.role === 'faculty' && (
                <>
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-emerald-500" /> Faculty Information
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {[
                        { icon: User, label: 'Full Name', value: profile?.full_name || 'Not Provided', color: 'text-emerald-500' },
                        { icon: Briefcase, label: 'Designation', value: profile?.designation || 'Faculty Member', color: 'text-emerald-500' },
                        { icon: Layers, label: 'Department', value: profile?.department?.name || 'Unassigned', color: 'text-indigo-500' },
                        { icon: Mail, label: 'Email Address', value: user?.email || 'N/A', color: 'text-indigo-500' },
                        { icon: Smartphone, label: 'Mobile Number', value: profile?.mobile_number || 'Not Provided', color: 'text-indigo-500' },
                        { icon: Calendar, label: 'Account Created', value: user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A', color: 'text-slate-500' },
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 hover:bg-slate-100/60 transition-colors">
                          <item.icon className={`w-5 h-5 ${item.color} mt-0.5 flex-shrink-0`} />
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">{item.label}</span>
                            <span className="text-sm font-bold text-slate-800">{item.value}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* --- STUDENT: Personal & Academic Details --- */}
              {profile?.role === 'member' && (
                <>
                  {/* Personal Information Card */}
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <User className="w-4 h-4 text-indigo-500" /> Personal Information
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <User className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Full Name</span>
                          <span className="text-sm font-bold text-slate-800">{profile?.full_name || 'Not Provided'}</span>
                          {(profile?.first_name || profile?.middle_name || profile?.last_name) && (
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              {[profile?.first_name, profile?.middle_name, profile?.last_name].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <Mail className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Email Address</span>
                          <span className="text-sm font-bold text-slate-800">{user?.email || 'Not Provided'}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <Smartphone className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Mobile Number</span>
                          <span className="text-sm font-bold text-slate-800">{profile?.mobile_number || 'Not Provided'}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <Calendar className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Account Created</span>
                          <span className="text-sm font-bold text-slate-800">
                            {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Academic & Institutional Details Card */}
                  <div className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-indigo-500" /> Academic & Institutional Details
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <Hash className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">University Seat Number (USN)</span>
                          <span className="text-sm font-bold font-mono text-slate-800 uppercase">{profile?.usn || 'Not Provided'}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <Layers className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Department</span>
                          <span className="text-sm font-bold text-slate-800">{profile?.department?.name || 'Not Assigned'}</span>
                          {profile?.department?.code && (
                            <span className="text-[10px] text-slate-400 block mt-0.5 font-mono">{profile.department.code}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <BookOpen className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Course Year & Semester</span>
                          <span className="text-sm font-bold text-slate-800">
                            {profile?.course_year || 'N/A'} {profile?.semester ? `· Sem ${profile.semester}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <Calendar className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Academic Batch</span>
                          <span className="text-sm font-bold text-slate-800">{profile?.batch || 'Not Provided'}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 md:col-span-2">
                        <Building className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div className="space-y-1">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">College / Institution Name</span>
                          <span className="text-sm font-bold text-slate-800 block">{profile?.college_name || 'Sir M. Visvesvaraya Institute of Technology'}</span>
                          <span className="text-[11px] text-slate-500 font-medium block">{profile?.university || 'Visvesvaraya Technological University (VTU)'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= EDIT TAB ================= */}
          {activeTab === 'edit' && (
            <div className="space-y-6">
              
              {/* Personal Information Form */}
              <div className="bg-white border border-border rounded-xl p-6 shadow-sm">
                <h2 className="text-base font-bold text-foreground mb-6 flex items-center gap-2">
                  <User className="w-5 h-5 text-indigo-500" /> Modify Personal Information
                </h2>
                <form onSubmit={handleUpdateProfile} className="space-y-5">
                  
                  {/* Name Fields */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">First Name</label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={e => setFirstName(e.target.value)}
                        placeholder="First Name"
                        className="form-input"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Middle Name</label>
                      <input
                        type="text"
                        value={middleName}
                        onChange={e => setMiddleName(e.target.value)}
                        placeholder="Middle Name (Optional)"
                        className="form-input"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Last Name</label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={e => setLastName(e.target.value)}
                        placeholder="Last Name"
                        className="form-input"
                      />
                    </div>
                  </div>

                  {/* Username Field */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Username</label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        placeholder="Choose a unique username"
                        className={`form-input pr-10 ${editUsernameStatus === 'taken' ? 'border-red-500' : ''}`}
                      />
                      <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        {editUsernameStatus === 'checking' && (
                          <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                        )}
                        {editUsernameStatus === 'available' && username !== profile?.username && (
                          <span className="text-emerald-500 text-xs font-bold font-mono">✓</span>
                        )}
                        {editUsernameStatus === 'taken' && (
                          <span className="text-red-500 text-xs font-bold font-mono">✗</span>
                        )}
                      </span>
                    </div>
                    {editUsernameStatus === 'taken' && (
                      <p className="text-red-500 text-[10px] mt-1 font-semibold">This username is already taken.</p>
                    )}
                  </div>

                  {/* Avatar Upload */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Avatar Image</label>
                    <div className="flex items-center gap-4">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt="Preview"
                          className="w-16 h-16 rounded-full object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-16 h-16 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center font-bold text-sm border border-slate-200 uppercase">
                          {getInitials(firstName || username)}
                        </div>
                      )}
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <label className="btn-secondary py-1.5 px-3 text-xs cursor-pointer flex items-center gap-1.5 hover:bg-slate-50 transition-colors">
                            {uploading ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <Camera className="w-3.5 h-3.5 text-slate-500" />
                                <span>Upload Image File</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleFormAvatarUpload}
                              disabled={uploading}
                              className="hidden"
                            />
                          </label>
                          {avatarUrl && (
                            <button
                              type="button"
                              onClick={() => setAvatarUrl('')}
                              className="text-xs font-bold text-red-650 hover:text-red-800 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={avatarUrl}
                          onChange={e => setAvatarUrl(e.target.value)}
                          placeholder="Or paste an image URL directly"
                          className="form-input text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bio Field */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Biography / Bio</label>
                    <textarea
                      rows={4}
                      value={bio}
                      onChange={e => setBio(e.target.value)}
                      placeholder="Describe your profile, courses, research domains, or key academic collaborations..."
                      className="form-input resize-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={saving || editUsernameStatus === 'taken'}
                      className="btn-primary gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>Save Personal Info</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Contact Information Card */}
              <div className="bg-white border border-border rounded-xl p-6 shadow-sm">
                <h2 className="text-base font-bold text-foreground mb-6 flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-indigo-500" /> Contact Information Update
                </h2>
                
                <div className="space-y-6">
                  {/* Email Update */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Email Address</label>
                    <div className="flex gap-3">
                      <input
                        type="email"
                        value={newEmail}
                        onChange={e => setNewEmail(e.target.value)}
                        placeholder={user?.email || "Enter new email"}
                        className="form-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={handleUpdateEmail}
                        disabled={updatingEmail || !newEmail || newEmail === user?.email}
                        className="btn-secondary text-xs px-4 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updatingEmail ? 'Sending...' : 'Update Email'}
                      </button>
                    </div>
                    {emailUpdateSent && (
                      <p className="text-[10px] text-emerald-600 font-medium mt-2 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" /> Verification links sent to old and new email addresses.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-100"></div>

                  {/* Mobile Update */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Mobile Number</label>
                    <div className="flex gap-3">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={newMobile}
                          onChange={e => setNewMobile(e.target.value)}
                          placeholder="e.g. 9876543210"
                          className={`form-input pr-10 ${editMobileStatus === 'taken' ? 'border-red-500' : ''}`}
                        />
                        <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                          {editMobileStatus === 'checking' && (
                            <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                          )}
                          {editMobileStatus === 'available' && newMobile !== profile?.mobile_number && (
                            <span className="text-emerald-500 text-xs font-bold font-mono">✓</span>
                          )}
                          {editMobileStatus === 'taken' && (
                            <span className="text-red-500 text-xs font-bold font-mono">✗</span>
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleUpdateMobile}
                        disabled={updatingMobile || !newMobile || newMobile === profile?.mobile_number || editMobileStatus === 'taken'}
                        className="btn-secondary text-xs px-4 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updatingMobile ? 'Updating...' : 'Update Mobile'}
                      </button>
                    </div>
                    {editMobileStatus === 'taken' && (
                      <p className="text-red-500 text-[10px] mt-1 font-semibold">This mobile number is already registered.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Academic & Institutional Details (Read Only) */}
              {profile?.role === 'member' && (
                <div className="bg-white border border-border rounded-xl p-6 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                      <Lock className="w-3 h-3" /> Read Only
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-foreground mb-1 flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-indigo-500" /> Academic & Institutional Details
                  </h2>
                  <p className="text-xs text-slate-400 mb-6">These details were set during registration and cannot be modified.</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">University Seat Number (USN)</label>
                      <input type="text" value={profile?.usn || ''} disabled className="form-input bg-slate-50 border-slate-100 cursor-not-allowed text-slate-600 font-mono uppercase text-sm" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Department</label>
                      <input type="text" value={profile?.department?.name || ''} disabled className="form-input bg-slate-50 border-slate-100 cursor-not-allowed text-slate-600 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Course Year & Semester</label>
                      <input type="text" value={`${profile?.course_year || 'N/A'} · Sem ${profile?.semester || 'N/A'}`} disabled className="form-input bg-slate-50 border-slate-100 cursor-not-allowed text-slate-600 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Academic Batch</label>
                      <input type="text" value={profile?.batch || ''} disabled className="form-input bg-slate-50 border-slate-100 cursor-not-allowed text-slate-600 text-sm" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Institution</label>
                      <input type="text" value={`${profile?.college_name || ''} — ${profile?.university || ''}`} disabled className="form-input bg-slate-50 border-slate-100 cursor-not-allowed text-slate-600 text-sm" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= SECURITY TAB ================= */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              {/* Change Password Card */}
              <div className="bg-white border border-border rounded-xl p-6 shadow-sm">
                <h2 className="text-base font-bold text-foreground mb-1">Change Password</h2>
                <p className="text-xs text-slate-400 mb-6">Enter your current password to verify your identity, then set a new one.</p>
                <form onSubmit={handleChangePassword} className="space-y-4">
                  {/* Old Password */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Current Password</label>
                      <button
                        type="button"
                        onClick={handleForgotOldPassword}
                        disabled={sendingResetEmail}
                        className="text-[11px] font-semibold text-primary hover:text-primary-hover hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {sendingResetEmail ? 'Sending...' : 'Forgot old password?'}
                      </button>
                    </div>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type={showOldPassword ? 'text' : 'password'}
                        required
                        value={oldPassword}
                        onChange={e => setOldPassword(e.target.value)}
                        placeholder="Enter your current password"
                        className="form-input pl-9 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPassword(!showOldPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-foreground"
                        tabIndex={-1}
                      >
                        {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Reset email sent banner */}
                  {resetEmailSent && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg font-medium flex items-start gap-2">
                      <Mail className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">Password reset link sent!</span>
                        <span>Check your email ({user?.email}) and follow the link to reset your password. You can close this page.</span>
                      </div>
                    </div>
                  )}

                  {/* Divider */}
                  <div className="border-t border-slate-100 pt-4">
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-3">Set New Password</p>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">New Password</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        placeholder="Enter your new password"
                        className="form-input pl-9 pr-10"
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-foreground"
                        tabIndex={-1}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {newPassword && newPassword.length < 6 && (
                      <p className="text-amber-500 text-[10px] mt-1 font-medium">Password must be at least 6 characters</p>
                    )}
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Confirm New Password</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="form-input pl-9 pr-10"
                      />
                    </div>
                    {confirmPassword && newPassword !== confirmPassword && (
                      <p className="text-red-500 text-[10px] mt-1 font-medium">Passwords do not match</p>
                    )}
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={updatingPassword || !oldPassword || !newPassword || !confirmPassword || newPassword !== confirmPassword}
                      className="btn-primary gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {updatingPassword ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>Update Password</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Account Info Card */}
              <div className="bg-white border border-border rounded-xl p-6 shadow-sm">
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-indigo-500" /> Account Security Info
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <Mail className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Registered Email</span>
                      <span className="text-sm font-bold text-slate-800">{user?.email || 'N/A'}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <Smartphone className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Mobile Number</span>
                      <span className="text-sm font-bold text-slate-800">{profile?.mobile_number || 'Not Provided'}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <Clock className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Last Sign-In</span>
                      <span className="text-sm font-bold text-slate-800">
                        {user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <Calendar className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Account Created</span>
                      <span className="text-sm font-bold text-slate-800">
                        {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
