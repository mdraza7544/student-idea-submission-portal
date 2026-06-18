-- =====================================================================
-- MIGRATION 014: CREATE FACULTY RPC
-- =====================================================================

-- RPC Function for HOD to manually create Faculty accounts
CREATE OR REPLACE FUNCTION public.create_faculty_user(
  p_email TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_username TEXT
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
  -- 1. Check if the executing user is a HOD
  SELECT role, department_id INTO v_actor_role, v_actor_dept_id FROM public.profiles WHERE id = auth.uid();
  IF v_actor_role IS DISTINCT FROM 'hod' THEN
    RAISE EXCEPTION 'Access denied: Only HODs can create Faculty accounts.';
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

  -- 7. Add entry to role_history and audit_logs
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
    'Faculty account created manually by HOD'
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
    json_build_object('email', p_email, 'full_name', p_full_name)::jsonb
  );

  RETURN json_build_object(
    'success', true,
    'user_id', v_new_user_id,
    'email', p_email
  )::jsonb;
END;
$$;
