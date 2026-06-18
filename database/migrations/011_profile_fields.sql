-- =====================================================================
-- MIGRATION 011: PROFILE FIELDS FOR DETAILED STUDENT SUBMISSION SYSTEM
-- =====================================================================

-- 1. Alter public.profiles table to add student metadata fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS middle_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT,
  ADD COLUMN IF NOT EXISTS usn TEXT,
  ADD COLUMN IF NOT EXISTS semester TEXT,
  ADD COLUMN IF NOT EXISTS batch TEXT,
  ADD COLUMN IF NOT EXISTS course_year TEXT,
  ADD COLUMN IF NOT EXISTS mobile_number TEXT,
  ADD COLUMN IF NOT EXISTS college_name TEXT DEFAULT 'Sir M. Visvesvaraya Institute of Technology',
  ADD COLUMN IF NOT EXISTS university TEXT DEFAULT 'Visvesvaraya Technological University (VTU)';

-- 2. Update trigger function to map metadata from auth.users to public.profiles upon registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id, 
    username, 
    full_name, 
    avatar_url, 
    role,
    department_id,
    first_name,
    middle_name,
    last_name,
    usn,
    semester,
    batch,
    course_year,
    mobile_number,
    college_name,
    university
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_user_meta_data->>'role', 'member'),
    (NEW.raw_user_meta_data->>'department_id')::uuid,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'middle_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.raw_user_meta_data->>'usn',
    NEW.raw_user_meta_data->>'semester',
    NEW.raw_user_meta_data->>'batch',
    NEW.raw_user_meta_data->>'course_year',
    NEW.raw_user_meta_data->>'mobile_number',
    COALESCE(NEW.raw_user_meta_data->>'college_name', 'Sir M. Visvesvaraya Institute of Technology'),
    COALESCE(NEW.raw_user_meta_data->>'university', 'Visvesvaraya Technological University (VTU)')
  )
  ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    full_name = EXCLUDED.full_name,
    first_name = EXCLUDED.first_name,
    middle_name = EXCLUDED.middle_name,
    last_name = EXCLUDED.last_name,
    usn = EXCLUDED.usn,
    semester = EXCLUDED.semester,
    batch = EXCLUDED.batch,
    course_year = EXCLUDED.course_year,
    mobile_number = EXCLUDED.mobile_number,
    college_name = EXCLUDED.college_name,
    university = EXCLUDED.university;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
