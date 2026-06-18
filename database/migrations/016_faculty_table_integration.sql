-- =====================================================================
-- MIGRATION 016: SEPARATE FACULTY TABLE INTEGRATION
-- =====================================================================

-- 1. Create the dedicated faculty table
CREATE TABLE IF NOT EXISTS public.faculty (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  designation TEXT,
  employee_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.faculty ENABLE ROW LEVEL SECURITY;

-- Add RLS Policies
DROP POLICY IF EXISTS select_faculty ON public.faculty;
CREATE POLICY select_faculty ON public.faculty
  FOR SELECT USING (auth.role() = 'authenticated');

-- 2. Update the create_faculty_user RPC to populate this table
-- First, drop the old version to prevent PostgREST overloaded function schema errors
DROP FUNCTION IF EXISTS public.create_faculty_user(TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_faculty_user(
  p_email TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_username TEXT,
  p_designation TEXT DEFAULT 'Assistant Professor',
  p_employee_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_user_id UUID := gen_random_uuid();
  v_actor_role TEXT;
  v_actor_dept_id UUID;
BEGIN
  -- 1. Check if the executing user is a HOD or Super Admin
  SELECT role, department_id INTO v_actor_role, v_actor_dept_id FROM public.profiles WHERE id = auth.uid();
  IF v_actor_role NOT IN ('hod', 'super_admin') THEN
    RAISE EXCEPTION 'Access denied: Only HODs or Super Admins can create Faculty accounts.';
  END IF;

  -- 2. Validate input
  IF p_email IS NULL OR p_email = '' THEN
    RAISE EXCEPTION 'Email is required';
  END IF;
  IF p_password IS NULL OR length(p_password) < 6 THEN
    RAISE EXCEPTION 'Password must be at least 6 characters';
  END IF;

  -- 3. Check if email already exists
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = p_email) THEN
    RAISE EXCEPTION 'User with this email already exists';
  END IF;

  -- 4. Check if username already exists in profiles
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = p_username) THEN
    RAISE EXCEPTION 'Username already taken';
  END IF;

  -- 5. Insert into auth.users
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_new_user_id,
    'authenticated',
    'authenticated',
    p_email,
    crypt(p_password, gen_salt('bf')),
    NOW(),
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    json_build_object('full_name', p_full_name, 'username', p_username, 'role', 'faculty', 'department_id', v_actor_dept_id::text)::jsonb,
    NOW(),
    NOW()
  );

  -- 6. Insert directly into public.profiles
  INSERT INTO public.profiles (
    id,
    username,
    full_name,
    role,
    department_id,
    updated_at
  ) VALUES (
    v_new_user_id,
    p_username,
    p_full_name,
    'faculty',
    v_actor_dept_id,
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    role = 'faculty',
    department_id = v_actor_dept_id,
    full_name = p_full_name,
    username = p_username,
    updated_at = NOW();

  -- 7. Insert directly into public.faculty
  INSERT INTO public.faculty (
    id,
    department_id,
    designation,
    employee_id,
    created_at,
    updated_at
  ) VALUES (
    v_new_user_id,
    v_actor_dept_id,
    p_designation,
    p_employee_id,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    designation = p_designation,
    employee_id = p_employee_id,
    updated_at = NOW();

  -- 8. Add entry to role_history and audit_logs
  INSERT INTO public.role_history (
    profile_id,
    old_role,
    new_role,
    changed_by,
    reason
  ) VALUES (
    v_new_user_id,
    'none',
    'faculty',
    auth.uid(),
    'Faculty account created manually by HOD/Admin'
  );

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    target_type,
    target_id,
    department_id,
    metadata
  ) VALUES (
    auth.uid(),
    'create_faculty',
    'profile',
    v_new_user_id,
    v_actor_dept_id,
    json_build_object('email', p_email, 'full_name', p_full_name, 'designation', p_designation)::jsonb
  );

  RETURN json_build_object(
    'success', true,
    'user_id', v_new_user_id,
    'email', p_email
  )::jsonb;
END;
$$;
