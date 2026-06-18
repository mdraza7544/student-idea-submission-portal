export type UserRole = 'super_admin' | 'hod' | 'faculty' | 'member';

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: UserRole;
  department_id: string | null;
  updated_at: string;
  // Student Metadata Fields
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  usn?: string | null;
  semester?: string | null;
  batch?: string | null;
  course_year?: string | null;
  mobile_number?: string | null;
  college_name?: string | null;
  university?: string | null;
  // Faculty Metadata Fields
  designation?: string | null;
  employee_id?: string | null;
  // Joined relation details
  department?: Department;
}

export type IdeaStatus = 
  | 'draft' 
  | 'published' 
  | 'completed'
  | 'pending_faculty'
  | 'faculty_approved'
  | 'faculty_rejected'
  | 'pending_hod'
  | 'hod_approved'
  | 'hod_rejected'
  | 'pending_principal'
  | 'principal_approved'
  | 'principal_rejected';

export type GroupStatus = 'active' | 'completed';

export interface Idea {
  id: string;
  title: string;
  description: string;
  content: string;
  author_id: string;
  status: IdeaStatus;
  tags: string[];
  group_id: string | null;
  faculty_id: string | null;
  type: 'individual' | 'faculty_project';
  remarks: any[];
  created_at: string;
  // Joined relation details
  author?: Profile;
  group?: Group;
  faculty?: Profile;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  creator_id: string;
  is_public: boolean;
  department_id: string | null;
  status: GroupStatus;
  shared_with_super_admin?: boolean;
  created_at: string;
  // Relation helpers
  member_count?: number;
  department?: Department;
  creator?: Profile;
}

export type GroupMemberRole = 'admin' | 'member';

export interface GroupMember {
  group_id: string;
  profile_id: string;
  role: GroupMemberRole;
  // Joined relation details
  profile?: Profile;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id?: string | null;
  group_id?: string | null;
  content: string;
  is_read: boolean;
  created_at: string;
  // Joined relation details
  sender?: Profile;
  receiver?: Profile;
  group?: Group;
}

export type AssetCategory = 'project_files' | 'documents' | 'other';

export interface Asset {
  id: string;
  name: string;
  s3_url: string;
  file_type: string;
  uploader_id: string;
  group_id: string | null;
  category: AssetCategory;
  created_at: string;
  // Joined relation details
  uploader?: Profile;
  group?: Group;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: 'new_idea' | 'new_message' | 'group_join' | 'system';
  title: string;
  content: string;
  is_read: boolean;
  reference_id: string | null;
  created_at: string;
}

export type NotificationType = 'new_idea' | 'new_message' | 'group_join' | 'system';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  content: string;
  is_read: boolean;
  created_at: string;
  reference_id: string | null;
}

// === Phase 7: Project Completion & Archive ===

export type AuditAction =
  | 'promote_hod'
  | 'demote_hod'
  | 'complete_project'
  | 'share_project'
  | 'delete_idea'
  | 'toggle_idea_status';

export interface SharedProject {
  id: string;
  group_id: string;
  shared_by: string | null;
  department_id: string;
  title: string;
  summary: string | null;
  completed_at: string | null;
  shared_at: string;
  is_featured: boolean;
  metadata: Record<string, unknown>;
  // Joined relations
  group?: Group;
  department?: Department;
  sharer?: Profile;
}

export interface ArchivedMessage {
  id: string;
  original_message_id: string;
  shared_project_id: string;
  sender_id: string | null;
  receiver_id: string | null;
  content: string;
  original_created_at: string;
  archived_at: string;
  // Joined relations
  sender?: Profile;
  receiver?: Profile;
}

export interface AuditLog {
  id: string;
  actor_id: string;
  action: AuditAction | string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  department_id: string | null;
  created_at: string;
  // Joined relations
  actor?: Profile;
}

export interface RoleHistory {
  id: string;
  profile_id: string;
  old_role: string;
  new_role: string;
  changed_by: string | null;
  reason: string | null;
  created_at: string;
  // Joined relations
  profile?: Profile;
  changer?: Profile;
}
