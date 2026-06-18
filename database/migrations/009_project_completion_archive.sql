-- =====================================================================
-- MIGRATION 009: PROJECT COMPLETION, SHARING & AUDIT SYSTEM
-- =====================================================================

-- 1. Extend idea status to support 'completed'
ALTER TABLE public.ideas DROP CONSTRAINT IF EXISTS ideas_status_check;
UPDATE public.ideas SET status = 'draft' WHERE status NOT IN ('draft', 'published', 'completed');
ALTER TABLE public.ideas
  ADD CONSTRAINT ideas_status_check CHECK (status IN ('draft', 'published', 'completed'));

-- 2. Add status column to groups
ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

-- Add constraint only if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'groups_status_check'
  ) THEN
    ALTER TABLE public.groups
      ADD CONSTRAINT groups_status_check CHECK (status IN ('active', 'completed'));
  END IF;
END $$;

-- 3. Shared Projects table (university-wide archive)
CREATE TABLE IF NOT EXISTS public.shared_projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE NOT NULL,
  shared_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  completed_at TIMESTAMPTZ,
  shared_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  is_featured BOOLEAN DEFAULT FALSE,
  metadata JSONB DEFAULT '{}'::JSONB
);

-- 4. Archived Messages table (immutable audit copies)
CREATE TABLE IF NOT EXISTS public.archived_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  original_message_id UUID NOT NULL,
  shared_project_id UUID REFERENCES public.shared_projects(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  receiver_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  original_created_at TIMESTAMPTZ NOT NULL,
  archived_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 5. Audit Logs table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  metadata JSONB DEFAULT '{}'::JSONB,
  department_id UUID REFERENCES public.departments(id),
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 6. Role History table
CREATE TABLE IF NOT EXISTS public.role_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  old_role TEXT NOT NULL,
  new_role TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);


-- =====================================================================
-- RLS POLICIES
-- =====================================================================

-- SHARED PROJECTS: Readable by all authenticated users (university-wide)
ALTER TABLE public.shared_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_shared_projects ON public.shared_projects
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY manage_shared_projects ON public.shared_projects
  FOR ALL USING (get_user_role() = 'super_admin');


-- ARCHIVED MESSAGES: Only super_admin can read/insert
ALTER TABLE public.archived_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_archived_messages ON public.archived_messages
  FOR SELECT USING (get_user_role() = 'super_admin');

CREATE POLICY insert_archived_messages ON public.archived_messages
  FOR INSERT WITH CHECK (get_user_role() = 'super_admin');


-- AUDIT LOGS: super_admin sees all, hod sees own department
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_audit_logs ON public.audit_logs
  FOR SELECT USING (
    get_user_role() = 'super_admin'
    OR (
      get_user_role() = 'hod'
      AND department_id = get_user_department_id()
    )
  );

CREATE POLICY insert_audit_logs ON public.audit_logs
  FOR INSERT WITH CHECK (
    get_user_role() IN ('super_admin', 'hod')
  );


-- ROLE HISTORY: Only super_admin can view
ALTER TABLE public.role_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_role_history ON public.role_history
  FOR SELECT USING (get_user_role() = 'super_admin');

CREATE POLICY insert_role_history ON public.role_history
  FOR INSERT WITH CHECK (
    get_user_role() IN ('super_admin', 'hod')
  );


-- =====================================================================
-- PERFORMANCE INDEXES
-- =====================================================================

CREATE INDEX IF NOT EXISTS idx_shared_projects_dept ON public.shared_projects(department_id);
CREATE INDEX IF NOT EXISTS idx_shared_projects_shared_at ON public.shared_projects(shared_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_projects_group ON public.shared_projects(group_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_archived_messages_project ON public.archived_messages(shared_project_id);
CREATE INDEX IF NOT EXISTS idx_role_history_profile ON public.role_history(profile_id);
CREATE INDEX IF NOT EXISTS idx_groups_status ON public.groups(status);
CREATE INDEX IF NOT EXISTS idx_ideas_status ON public.ideas(status);


-- =====================================================================
-- REALTIME: Add new tables to publication
-- =====================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'shared_projects'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shared_projects;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'audit_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
  END IF;
END $$;
