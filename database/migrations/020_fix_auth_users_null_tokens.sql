-- =====================================================================
-- MIGRATION 020: FIX AUTH USERS NULL TOKENS FOR MANUAL INSERTS
-- =====================================================================

-- 1. Fix existing broken users by ensuring required string columns are not NULL
-- Supabase GoTrue crashes on login if these columns are NULL instead of empty strings
UPDATE auth.users
SET 
  confirmation_token = COALESCE(confirmation_token, ''),
  recovery_token = COALESCE(recovery_token, ''),
  email_change_token_new = COALESCE(email_change_token_new, ''),
  email_change = COALESCE(email_change, '')
WHERE confirmation_token IS NULL 
   OR recovery_token IS NULL 
   OR email_change_token_new IS NULL 
   OR email_change IS NULL;

-- 2. Update create_faculty_user to explicitly insert empty strings for tokens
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

  -- 5. Insert into auth.users WITH REQUIRED TOKENS AS EMPTY STRINGS
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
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
    '', -- confirmation_token must not be NULL
    '', -- recovery_token must not be NULL
    '', -- email_change_token_new must not be NULL
    '', -- email_change must not be NULL
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    json_build_object('full_name', p_full_name, 'username', p_username, 'role', 'faculty', 'department_id', v_actor_dept_id::text)::jsonb,
    NOW(),
    NOW()
  );

  -- 6. Insert into auth.identities
  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    v_new_user_id,
    v_new_user_id::text,
    jsonb_build_object('sub', v_new_user_id, 'email', p_email),
    'email',
    NOW(),
    NOW()
  );

  -- 7. Insert directly into public.profiles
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

  -- 8. Insert directly into public.faculty_profiles
  INSERT INTO public.faculty_profiles (
    id,
    department_id,
    designation,
    employee_id,
    email,
    temporary_password,
    created_at,
    updated_at
  ) VALUES (
    v_new_user_id,
    v_actor_dept_id,
    p_designation,
    p_employee_id,
    p_email,
    p_password,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    designation = p_designation,
    employee_id = p_employee_id,
    email = p_email,
    temporary_password = p_password,
    updated_at = NOW();

  -- 9. Add entry to role_history and audit_logs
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

  NOTIFY pgrst, 'reload schema';

  RETURN json_build_object(
    'success', true,
    'user_id', v_new_user_id,
    'email', p_email
  )::jsonb;
END;
$$;

-- 3. Update create_hod_user to explicitly insert empty strings for tokens
CREATE OR REPLACE FUNCTION public.create_hod_user(
  p_email TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_username TEXT,
  p_department_id UUID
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
  -- 1. Check if the executing user is a super_admin or hod
  SELECT role, department_id INTO v_actor_role, v_actor_dept_id FROM public.profiles WHERE id = auth.uid();
  IF v_actor_role NOT IN ('super_admin', 'hod') THEN
    RAISE EXCEPTION 'Access denied: Only super admins or HODs can create HOD accounts.';
  END IF;

  IF v_actor_role = 'hod' AND p_department_id != v_actor_dept_id THEN
    RAISE EXCEPTION 'Access denied: HODs can only create HOD accounts for their own department.';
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

  -- 5. Insert into auth.users WITH REQUIRED TOKENS AS EMPTY STRINGS
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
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
    '', -- confirmation_token must not be NULL
    '', -- recovery_token must not be NULL
    '', -- email_change_token_new must not be NULL
    '', -- email_change must not be NULL
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    json_build_object('full_name', p_full_name, 'username', p_username, 'role', 'hod', 'department_id', p_department_id::text)::jsonb,
    NOW(),
    NOW()
  );

  -- 6. Insert into auth.identities
  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    v_new_user_id,
    v_new_user_id::text,
    jsonb_build_object('sub', v_new_user_id, 'email', p_email),
    'email',
    NOW(),
    NOW()
  );

  -- 7. Insert directly into public.profiles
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
    'hod',
    p_department_id,
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    role = 'hod',
    department_id = p_department_id,
    full_name = p_full_name,
    username = p_username,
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
    'hod',
    auth.uid(),
    'HOD account created manually'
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
    'create_hod',
    'profile',
    v_new_user_id,
    p_department_id,
    json_build_object('email', p_email, 'full_name', p_full_name)::jsonb
  );

  RETURN json_build_object(
    'success', true,
    'user_id', v_new_user_id,
    'email', p_email
  )::jsonb;
END;
$$;
