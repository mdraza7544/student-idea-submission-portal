-- =====================================================================
-- MIGRATION 008: MULTI-DEPARTMENT ARCHITECTURE
-- =====================================================================

-- 1. Create departments table
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. Add department_id to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

-- 3. Update role constraint to support new roles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- Migrate existing 'admin' users to 'hod' role BEFORE adding the new constraint
UPDATE public.profiles SET role = 'hod' WHERE role = 'admin';
-- Catch-all for any other legacy roles
UPDATE public.profiles SET role = 'member' WHERE role NOT IN ('super_admin', 'hod', 'member');

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('super_admin', 'hod', 'member'));

-- 4. Add department_id to groups
ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE;

-- 5. RLS helper functions
CREATE OR REPLACE FUNCTION public.get_user_department_id()
RETURNS UUID AS $$
  SELECT department_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 6. Enable RLS on departments
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_departments ON public.departments
  FOR SELECT USING (true);

CREATE POLICY manage_departments ON public.departments
  FOR ALL USING (get_user_role() = 'super_admin');

-- 7. Seed initial departments (Full List Provided by User)
INSERT INTO public.departments (name, code) VALUES
  ('Computer Science & Engineering', 'CSE'),
  ('Information Science & Engineering', 'ISE'),
  ('Electronics & Communication Engineering', 'ECE'),
  ('Telecommunication Engineering', 'TE'),
  ('Civil Engineering', 'CE'),
  ('Environmental Engineering', 'EVE'),
  ('Ceramics & Cement Technology', 'CCT'),
  ('Mechanical Engineering', 'ME'),
  ('Aeronautical Engineering', 'AE'),
  ('Mining Engineering', 'MNE'),
  ('Electrical & Electronics Engineering', 'EEE'),
  ('Biomedical Engineering', 'BME'),
  ('Instrumentation Technology', 'IT'),
  ('Medical Electronics', 'MEL'),
  ('Automobile Engineering', 'AUE'),
  ('Biotechnology Engineering', 'BT'),
  ('Chemical Engineering', 'CHE'),
  ('Polymer Science & Technology', 'PST'),
  ('Silk Technology', 'ST'),
  ('Textile Technology', 'TT'),
  ('Industrial & Production Engineering', 'IPE'),
  ('Industrial Engineering & Management', 'IEM'),
  ('Manufacturing Science & Engineering', 'MSE'),
  ('Architecture', 'BARCH'),
  ('Master of Computer Applications', 'MCA'),
  ('Master of Business Administration', 'MBA'),
  ('Nano Technology', 'NT'),
  ('Basic Sciences', 'BS')
ON CONFLICT (code) DO NOTHING;

-- Data Migration: Assign existing users to CSE by default to prevent orphaned data
UPDATE public.profiles 
SET department_id = (SELECT id FROM public.departments WHERE code = 'CSE') 
WHERE department_id IS NULL;

-- Also update existing groups to match their creator's new department
UPDATE public.groups
SET department_id = (SELECT department_id FROM public.profiles WHERE id = groups.creator_id)
WHERE department_id IS NULL;

-- 8. Add departments table to Realtime publication
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'departments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.departments;
  END IF;
END $$;

-- 9. Update handle_new_user trigger to accept department_id from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, avatar_url, role, department_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_user_meta_data->>'role', 'member'),
    NULLIF(NEW.raw_user_meta_data->>'department_id', '')::UUID
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- =====================================================================
-- UPDATED RLS POLICIES FOR DEPARTMENT ISOLATION
-- =====================================================================

-- PROFILES: Users see only their own department members (or all if super_admin)
DROP POLICY IF EXISTS select_profiles ON public.profiles;
CREATE POLICY select_profiles ON public.profiles
  FOR SELECT USING (
    get_user_role() = 'super_admin'
    OR department_id = get_user_department_id()
  );

-- IDEAS: Users see published ideas from their own department only
DROP POLICY IF EXISTS select_ideas ON public.ideas;
CREATE POLICY select_ideas ON public.ideas
  FOR SELECT USING (
    get_user_role() = 'super_admin'
    OR auth.uid() = author_id
    OR (
      status = 'published'
      AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = ideas.author_id
        AND department_id = get_user_department_id()
      )
    )
  );

-- GROUPS: Groups visible only within the same department
DROP POLICY IF EXISTS select_groups ON public.groups;
CREATE POLICY select_groups ON public.groups
  FOR SELECT USING (
    get_user_role() = 'super_admin'
    OR department_id = get_user_department_id()
  );

DROP POLICY IF EXISTS insert_groups ON public.groups;
CREATE POLICY insert_groups ON public.groups
  FOR INSERT WITH CHECK (
    auth.uid() = creator_id
    AND department_id = get_user_department_id()
  );

-- MESSAGES: Messages restricted to same-department users
DROP POLICY IF EXISTS select_messages ON public.messages;
CREATE POLICY select_messages ON public.messages
  FOR SELECT USING (
    (auth.uid() = sender_id OR auth.uid() = receiver_id)
    AND (
      get_user_role() = 'super_admin'
      OR EXISTS (
        SELECT 1 FROM public.profiles p1, public.profiles p2
        WHERE p1.id = sender_id AND p2.id = receiver_id
        AND p1.department_id = p2.department_id
        AND p1.department_id = get_user_department_id()
      )
    )
  );
