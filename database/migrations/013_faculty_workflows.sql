-- =====================================================================
-- MIGRATION 013: FACULTY ROLES AND MULTI-TIER WORKFLOWS
-- =====================================================================

-- 1. Update Role Constraint in Profiles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check 
  CHECK (role IN ('super_admin', 'hod', 'faculty', 'member'));

-- 2. Expand Ideas Table
ALTER TABLE public.ideas 
  ADD COLUMN IF NOT EXISTS faculty_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'individual' CHECK (type IN ('individual', 'faculty_project')),
  ADD COLUMN IF NOT EXISTS remarks JSONB DEFAULT '[]'::jsonb NOT NULL;

-- 3. Update Idea Status Constraint
ALTER TABLE public.ideas DROP CONSTRAINT IF EXISTS ideas_status_check;

ALTER TABLE public.ideas
  ADD CONSTRAINT ideas_status_check 
  CHECK (status IN (
    'draft', 
    'published', 
    'completed',
    'pending_faculty',
    'faculty_approved',
    'faculty_rejected',
    'pending_hod',
    'hod_approved',
    'hod_rejected',
    'pending_principal',
    'principal_approved',
    'principal_rejected'
  ));

-- 4. Update Groups: private by default
ALTER TABLE public.groups
  ALTER COLUMN is_public SET DEFAULT FALSE;

-- End of migration
