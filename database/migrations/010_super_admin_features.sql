-- =====================================================================
-- MIGRATION 010: SUPER ADMIN PRIVILEGES & SHARING WORKFLOWS
-- =====================================================================

-- 1. Add shared_with_super_admin column to groups
ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS shared_with_super_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Update select_groups policy
-- If user is super_admin, they can ONLY see groups where shared_with_super_admin is true.
-- For other roles, they can only see groups within their own department.
DROP POLICY IF EXISTS select_groups ON public.groups;
CREATE POLICY select_groups ON public.groups
  FOR SELECT USING (
    (get_user_role() = 'super_admin' AND shared_with_super_admin = true)
    OR (get_user_role() != 'super_admin' AND department_id = get_user_department_id())
  );

-- 3. Update select_ideas policy
-- If user is super_admin, they can only see ideas linked to a group that has shared_with_super_admin = true.
-- For other roles, they see their own ideas, or published ideas in their department, or ideas in shared archive (shared_projects table).
DROP POLICY IF EXISTS select_ideas ON public.ideas;
CREATE POLICY select_ideas ON public.ideas
  FOR SELECT USING (
    (get_user_role() = 'super_admin' AND EXISTS (
      SELECT 1 FROM public.groups
      WHERE groups.id = ideas.group_id
      AND groups.shared_with_super_admin = true
    ))
    OR (
      get_user_role() != 'super_admin'
      AND (
        auth.uid() = author_id
        OR (
          status = 'published'
          AND EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = ideas.author_id
            AND department_id = get_user_department_id()
          )
        )
        OR EXISTS (
          SELECT 1 FROM public.shared_projects
          WHERE shared_projects.group_id = ideas.group_id
        )
      )
    )
  );

-- 4. Update select_assets policy
-- If user is super_admin, they can only see assets linked to a group that has shared_with_super_admin = true.
-- For other roles, they see their own uploaded assets, or assets uploaded by someone in their own department, or assets belonging to a group they are member of, or assets in shared_projects.
DROP POLICY IF EXISTS select_assets ON public.assets;
CREATE POLICY select_assets ON public.assets
  FOR SELECT USING (
    (get_user_role() = 'super_admin' AND EXISTS (
      SELECT 1 FROM public.groups
      WHERE groups.id = assets.group_id
      AND groups.shared_with_super_admin = true
    ))
    OR uploader_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_members.group_id = assets.group_id
      AND group_members.profile_id = auth.uid()
    )
    OR (
      get_user_role() != 'super_admin'
      AND (
        EXISTS (
          SELECT 1 FROM public.profiles p1
          WHERE p1.id = assets.uploader_id
          AND p1.department_id = get_user_department_id()
        )
        OR EXISTS (
          SELECT 1 FROM public.shared_projects
          WHERE shared_projects.group_id = assets.group_id
        )
      )
    )
  );

-- 5. Update select_messages policy to allow Super Admin to message HODs
-- A user can only select messages if they are the sender or receiver.
-- If user is super_admin, they can only see messages with HODs.
-- If user is member, they can only see messages with HODs or other members in their department.
DROP POLICY IF EXISTS select_messages ON public.messages;
CREATE POLICY select_messages ON public.messages
  FOR SELECT USING (
    (auth.uid() = sender_id OR auth.uid() = receiver_id)
    AND (
      -- If logged in user is super_admin, the partner must be HOD
      (
        get_user_role() = 'super_admin'
        AND EXISTS (
          SELECT 1 FROM public.profiles partner
          WHERE partner.id = (CASE WHEN sender_id = auth.uid() THEN receiver_id ELSE sender_id END)
          AND partner.role = 'hod'
        )
      )
      -- If partner is super_admin, the logged in user must be HOD
      OR (
        EXISTS (
          SELECT 1 FROM public.profiles partner
          WHERE partner.id = (CASE WHEN sender_id = auth.uid() THEN receiver_id ELSE sender_id END)
          AND partner.role = 'super_admin'
        )
        AND get_user_role() = 'hod'
      )
      -- Otherwise, standard department isolation
      OR (
        get_user_role() != 'super_admin'
        AND EXISTS (
          SELECT 1 FROM public.profiles partner
          WHERE partner.id = (CASE WHEN sender_id = auth.uid() THEN receiver_id ELSE sender_id END)
          AND partner.role != 'super_admin'
          AND partner.department_id = get_user_department_id()
        )
      )
    )
  );

-- 6. Update insert_messages policy to enforce "only HOD can message Super Admin" at database level
DROP POLICY IF EXISTS insert_messages ON public.messages;
CREATE POLICY insert_messages ON public.messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND (
      -- Sender is super_admin: receiver must be HOD
      (
        get_user_role() = 'super_admin'
        AND (SELECT role FROM public.profiles WHERE id = receiver_id) = 'hod'
      )
      -- Receiver is super_admin: sender must be HOD
      OR (
        (SELECT role FROM public.profiles WHERE id = receiver_id) = 'super_admin'
        AND get_user_role() = 'hod'
      )
      -- Otherwise (neither is super_admin): standard department isolation
      OR (
        get_user_role() != 'super_admin'
        AND (SELECT role FROM public.profiles WHERE id = receiver_id) != 'super_admin'
        AND (SELECT department_id FROM public.profiles WHERE id = receiver_id) = get_user_department_id()
      )
    )
  );

-- 7. RPC Function for Super Admin to manually create HOD accounts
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
BEGIN
  -- 1. Check if the executing user is a super_admin
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = auth.uid();
  IF v_actor_role IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Access denied: Only super admins can create HOD accounts.';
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
    json_build_object('full_name', p_full_name, 'username', p_username, 'role', 'hod', 'department_id', p_department_id::text)::jsonb,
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
    'hod',
    auth.uid(),
    'HOD account created manually by Super Admin'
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
