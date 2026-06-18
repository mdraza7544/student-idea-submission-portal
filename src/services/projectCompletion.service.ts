import { supabase } from '../lib/supabase';

/**
 * Mark a group as completed and update all linked published ideas.
 */
export async function markGroupCompleted(groupId: string, actorId: string) {
  // 1. Update group status
  const { error: groupErr } = await supabase
    .from('groups')
    .update({ status: 'completed' })
    .eq('id', groupId);

  if (groupErr) throw groupErr;

  // 2. Update all published ideas linked to this group to 'completed'
  const { error: ideasErr } = await supabase
    .from('ideas')
    .update({ status: 'completed' })
    .eq('group_id', groupId)
    .eq('status', 'published');

  if (ideasErr) throw ideasErr;

  // 3. Create audit log entry
  const { data: group } = await supabase
    .from('groups')
    .select('department_id')
    .eq('id', groupId)
    .single();

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'complete_project',
    target_type: 'group',
    target_id: groupId,
    department_id: group?.department_id,
    metadata: { completed_at: new Date().toISOString() },
  });
}

/**
 * Fetch completed groups, optionally filtered by department.
 */
export async function getCompletedProjects(departmentId?: string) {
  let query = supabase
    .from('groups')
    .select('*, department:departments(*), creator:profiles!groups_creator_id_fkey(*)')
    .eq('status', 'completed')
    .order('created_at', { ascending: false });

  if (departmentId) {
    query = query.eq('department_id', departmentId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}
