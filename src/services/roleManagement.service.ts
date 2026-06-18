import { supabase } from '../lib/supabase';
import type { UserRole } from '../types';

/**
 * Promote a user to HOD with full audit trail.
 */
export async function promoteToHod(userId: string, actorId: string, reason?: string) {
  // 1. Get current role
  const { data: profile, error: fetchErr } = await supabase
    .from('profiles')
    .select('role, department_id')
    .eq('id', userId)
    .single();

  if (fetchErr || !profile) throw fetchErr || new Error('User not found');
  if (profile.role === 'hod') throw new Error('User is already an HOD');
  if (profile.role === 'super_admin') throw new Error('Cannot modify super admin role');

  const oldRole = profile.role;

  // 2. Update role
  const { error: updateErr } = await supabase
    .from('profiles')
    .update({ role: 'hod' as UserRole })
    .eq('id', userId);

  if (updateErr) throw updateErr;

  // 3. Insert role history
  await supabase.from('role_history').insert({
    profile_id: userId,
    old_role: oldRole,
    new_role: 'hod',
    changed_by: actorId,
    reason: reason || null,
  });

  // 4. Insert audit log
  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'promote_hod',
    target_type: 'profile',
    target_id: userId,
    department_id: profile.department_id,
    metadata: { old_role: oldRole, new_role: 'hod', reason },
  });
}

/**
 * Demote an HOD back to member with full audit trail.
 */
export async function demoteFromHod(userId: string, actorId: string, reason?: string) {
  // 1. Get current role
  const { data: profile, error: fetchErr } = await supabase
    .from('profiles')
    .select('role, department_id')
    .eq('id', userId)
    .single();

  if (fetchErr || !profile) throw fetchErr || new Error('User not found');
  if (profile.role !== 'hod') throw new Error('User is not an HOD');

  // 2. Update role
  const { error: updateErr } = await supabase
    .from('profiles')
    .update({ role: 'member' as UserRole })
    .eq('id', userId);

  if (updateErr) throw updateErr;

  // 3. Insert role history
  await supabase.from('role_history').insert({
    profile_id: userId,
    old_role: 'hod',
    new_role: 'member',
    changed_by: actorId,
    reason: reason || null,
  });

  // 4. Insert audit log
  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'demote_hod',
    target_type: 'profile',
    target_id: userId,
    department_id: profile.department_id,
    metadata: { old_role: 'hod', new_role: 'member', reason },
  });
}

/**
 * Fetch role change history for a user.
 */
export async function getRoleHistory(userId: string) {
  const { data, error } = await supabase
    .from('role_history')
    .select('*, profile:profiles!role_history_profile_id_fkey(*), changer:profiles!role_history_changed_by_fkey(*)')
    .eq('profile_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Fetch audit logs, optionally filtered by department.
 */
export async function getAuditLogs(departmentId?: string, limit = 50) {
  let query = supabase
    .from('audit_logs')
    .select('*, actor:profiles!audit_logs_actor_id_fkey(*)')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (departmentId) {
    query = query.eq('department_id', departmentId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
