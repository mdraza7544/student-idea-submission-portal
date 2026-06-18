import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Group } from '../types';
import { 
  Plus, 
  Lock, 
  ArrowRight, 
  X, 
  UsersRound, 
  Check, 
  AlertCircle
} from 'lucide-react';

const groupSchema = z.object({
  name: z.string()
    .min(3, 'Group name must be at least 3 characters')
    .max(50, 'Group name must be less than 50 characters'),
  description: z.string()
    .max(250, 'Description must be less than 250 characters')
    .optional(),
});

type GroupFormValues = z.infer<typeof groupSchema>;

interface HydratedGroup extends Group {
  group_members: Array<{
    profile_id: string;
    role: string;
    profile: {
      id: string;
      full_name: string | null;
      username: string | null;
      avatar_url: string | null;
    } | null;
  }>;
}

export const GroupsPage: React.FC = () => {
  const { user, departmentId, isSuperAdmin, isHod } = useAuth();
  
  const [groups, setGroups] = useState<HydratedGroup[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: '',
      description: '',
    }
  });

  const fetchGroups = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('groups')
        .select('*, group_members(*, profile:profiles(*))')
        .order('created_at', { ascending: false });

      if (!isSuperAdmin && departmentId) {
        query = query.eq('department_id', departmentId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setGroups((data || []) as HydratedGroup[]);
    } catch (err) {
      console.error('Error fetching groups directory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const onCreateGroup = async (values: GroupFormValues) => {
    if (!user) return;
    try {
      setSubmitting(true);
      setModalError(null);

      // 1. Create the Group
      const { data: newGroup, error: groupErr } = await supabase
        .from('groups')
        .insert({
          name: values.name.trim(),
          description: values.description?.trim() || null,
          is_public: false,
          creator_id: user.id,
          department_id: departmentId,
        })
        .select()
        .single();

      if (groupErr) throw groupErr;

      // 2. Add the creator as the Group Administrator
      const { error: memberErr } = await supabase
        .from('group_members')
        .insert({
          group_id: newGroup.id,
          profile_id: user.id,
          role: 'admin'
        });

      if (memberErr) throw memberErr;

      // 3. Reset state & Reload
      reset();
      setShowCreateModal(false);
      await fetchGroups();
    } catch (err: any) {
      console.error('Error creating group:', err);
      setModalError(err.message || 'Failed to create group.');
    } finally {
      setSubmitting(false);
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

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 leading-tight">Collaboration Groups</h1>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">
            Browse active student teams, align with research squads, or spawn a new project hub.
          </p>
        </div>
        {!isSuperAdmin && !isHod && (
          <button
            onClick={() => {
              setModalError(null);
              setShowCreateModal(true);
            }}
            className="btn-primary self-start sm:self-center h-10 px-4 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create Group</span>
          </button>
        )}
      </div>

      {/* Directory Grid */}
      {groups.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {groups.map((group) => {
            const isJoined = group.group_members.some(m => m.profile_id === user?.id);
            const memberCount = group.group_members.length;

            return (
              <div key={group.id} className="bg-white border border-border rounded-xl shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden">
                <div className="p-6 space-y-4">
                  {/* Header badges */}
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 border border-slate-200 text-slate-600 uppercase tracking-wide">
                      <Lock className="w-3 h-3" />
                      <span>Private</span>
                    </span>

                    {isJoined && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-600">
                        <Check className="w-3.5 h-3.5" />
                        <span>Joined</span>
                      </span>
                    )}
                  </div>

                  {/* Title & Desc */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors leading-tight">
                      {group.name}
                    </h3>
                    <p className="text-xs text-muted mt-1 leading-relaxed line-clamp-2 min-h-[32px]">
                      {group.description || 'No description provided for this group.'}
                    </p>
                  </div>

                  {/* Avatars Stack & Member Count */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                    <div className="flex -space-x-2 overflow-hidden">
                      {group.group_members.slice(0, 4).map((member) => (
                        <div key={member.profile_id} title={member.profile?.full_name || 'Member'}>
                          {member.profile?.avatar_url ? (
                            <img
                              src={member.profile.avatar_url}
                              alt={member.profile.full_name || 'Profile'}
                              className="inline-block h-6.5 w-6.5 rounded-full ring-2 ring-white object-cover"
                            />
                          ) : (
                            <div className="inline-block h-6.5 w-6.5 rounded-full ring-2 ring-white bg-slate-200 text-slate-600 text-[9px] font-bold flex items-center justify-center border border-slate-300 uppercase">
                              {getInitials(member.profile?.full_name || member.profile?.username || null)}
                            </div>
                          )}
                        </div>
                      ))}
                      {memberCount > 4 && (
                        <div className="inline-block h-6.5 w-6.5 rounded-full ring-2 ring-white bg-slate-100 border border-slate-200 text-slate-500 text-[8px] font-bold flex items-center justify-center">
                          +{memberCount - 4}
                        </div>
                      )}
                    </div>

                    <span className="text-[10px] font-semibold text-slate-500">
                      {memberCount} collaborator{memberCount !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Card footer actions */}
                <div className="px-6 py-3.5 bg-slate-50 border-t border-border flex items-center justify-between gap-4">
                  <Link
                    to={`/groups/${group.id}`}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-primary transition-colors"
                  >
                    <span>View Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                </div>
              </div>
            );
          })}
        </div>
      ) : (
        !loading && (
          <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-lg mx-auto flex flex-col items-center">
            <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4">
              <UsersRound className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No Groups Found</h3>
            <p className="text-xs text-muted max-w-sm mt-2 leading-relaxed">
              There are no active collaboration groups registered in the directory. Spawn a new group to coordinate project proposals with classmates!
            </p>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="btn-primary mt-5 text-xs font-semibold px-5 py-2.5 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create the First Group</span>
            </button>
          </div>
        )
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-border rounded-xl p-6 shadow-sm space-y-4 animate-pulse">
              <div className="w-20 h-5 bg-slate-100 rounded-full"></div>
              <div className="w-1/2 h-5 bg-slate-100 rounded"></div>
              <div className="space-y-2">
                <div className="w-full h-3 bg-slate-100 rounded"></div>
                <div className="w-2/3 h-3 bg-slate-50 rounded"></div>
              </div>
              <div className="border-t border-slate-50 pt-4 flex items-center justify-between">
                <div className="flex -space-x-1.5">
                  <div className="w-6 h-6 rounded-full bg-slate-150"></div>
                  <div className="w-6 h-6 rounded-full bg-slate-150"></div>
                </div>
                <div className="w-16 h-3 bg-slate-100 rounded"></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Creation Modal Backdrop */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-border w-full max-w-md rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">Create Collaboration Group</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 hover:bg-slate-200 text-slate-500 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSubmit(onCreateGroup)} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Group Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Group Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lunar Rover Chassis Team"
                  {...register('name')}
                  className={`form-input h-10 ${errors.name ? 'border-red-300 focus:ring-red-500/10' : ''}`}
                />
                {errors.name && (
                  <p className="text-[10px] text-red-500 font-semibold">{errors.name.message}</p>
                )}
              </div>

              {/* Group Description */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Description
                </label>
                <textarea
                  placeholder="Summarize the project targets, guidelines, and workspace focus..."
                  rows={3}
                  {...register('description')}
                  className={`form-input py-2.5 resize-none ${errors.description ? 'border-red-300 focus:ring-red-500/10' : ''}`}
                ></textarea>
                {errors.description && (
                  <p className="text-[10px] text-red-500 font-semibold">{errors.description.message}</p>
                )}
              </div>


              <div className="border-t border-border pt-5 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={submitting}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-bold transition-all disabled:opacity-55"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary h-9 px-5 text-xs font-bold disabled:opacity-55 flex items-center justify-center"
                >
                  {submitting ? 'Creating...' : 'Create Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default GroupsPage;
