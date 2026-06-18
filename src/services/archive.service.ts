import { supabase } from '../lib/supabase';
import type { SharedProject } from '../types';

/**
 * Share a completed project university-wide.
 * Creates a shared_projects record and archives group messages.
 */
export async function shareProject(
  groupId: string,
  actorId: string,
  title: string,
  summary?: string
) {
  // 1. Get group details
  const { data: group, error: groupErr } = await supabase
    .from('groups')
    .select('*, department:departments(*)')
    .eq('id', groupId)
    .single();

  if (groupErr || !group) throw groupErr || new Error('Group not found');
  if (group.status !== 'completed') throw new Error('Group must be completed before sharing');

  // 2. Check if already shared
  const { data: existing } = await supabase
    .from('shared_projects')
    .select('id')
    .eq('group_id', groupId)
    .maybeSingle();

  if (existing) throw new Error('This project has already been shared');

  // 3. Create shared_projects record
  const { data: sharedProject, error: insertErr } = await supabase
    .from('shared_projects')
    .insert({
      group_id: groupId,
      shared_by: actorId,
      department_id: group.department_id,
      title,
      summary: summary || null,
      completed_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (insertErr) throw insertErr;

  // 4. Archive group messages — fetch all messages where both sender and
  //    receiver are members of this group
  const { data: members } = await supabase
    .from('group_members')
    .select('profile_id')
    .eq('group_id', groupId);

  if (members && members.length > 0) {
    const memberIds = members.map(m => m.profile_id);

    const { data: messages } = await supabase
      .from('messages')
      .select('*')
      .in('sender_id', memberIds)
      .in('receiver_id', memberIds)
      .order('created_at', { ascending: true });

    if (messages && messages.length > 0) {
      const archivedRecords = messages.map(msg => ({
        original_message_id: msg.id,
        shared_project_id: sharedProject.id,
        sender_id: msg.sender_id,
        receiver_id: msg.receiver_id,
        content: msg.content,
        original_created_at: msg.created_at,
      }));

      await supabase.from('archived_messages').insert(archivedRecords);
    }
  }

  // 5. Create audit log
  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'share_project',
    target_type: 'shared_project',
    target_id: sharedProject.id,
    department_id: group.department_id,
    metadata: { title, group_id: groupId },
  });

  return sharedProject as SharedProject;
}

/**
 * Fetch all shared projects, optionally filtered by department.
 */
export async function getSharedProjects(departmentId?: string) {
  let query = supabase
    .from('shared_projects')
    .select('*, group:groups(*), department:departments(*), sharer:profiles!shared_projects_shared_by_fkey(*)')
    .order('shared_at', { ascending: false });

  if (departmentId) {
    query = query.eq('department_id', departmentId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as SharedProject[];
}

/**
 * Fetch a single shared project with all related data.
 */
export async function getSharedProjectDetail(sharedProjectId: string) {
  // 1. Get the shared project record
  const { data: project, error } = await supabase
    .from('shared_projects')
    .select('*, group:groups(*), department:departments(*), sharer:profiles!shared_projects_shared_by_fkey(*)')
    .eq('id', sharedProjectId)
    .single();

  if (error) throw error;
  if (!project) throw new Error('Shared project not found');

  // 2. Get group members
  const { data: members } = await supabase
    .from('group_members')
    .select('*, profile:profiles(*)')
    .eq('group_id', project.group_id);

  // 3. Get linked ideas
  const { data: ideas } = await supabase
    .from('ideas')
    .select('*, author:profiles!ideas_author_id_fkey(*)')
    .eq('group_id', project.group_id)
    .in('status', ['published', 'completed']);

  // 4. Get linked assets
  const { data: assets } = await supabase
    .from('assets')
    .select('*, uploader:profiles(*)')
    .eq('group_id', project.group_id);

  return {
    project: project as SharedProject,
    members: members || [],
    ideas: ideas || [],
    assets: assets || [],
  };
}

/**
 * Fetch archived messages for a shared project (Super Admin only).
 */
export async function getArchivedMessages(sharedProjectId: string) {
  const { data, error } = await supabase
    .from('archived_messages')
    .select('*, sender:profiles!archived_messages_sender_id_fkey(*), receiver:profiles!archived_messages_receiver_id_fkey(*)')
    .eq('shared_project_id', sharedProjectId)
    .order('original_created_at', { ascending: true });

  if (error) throw error;
  return data || [];
}
