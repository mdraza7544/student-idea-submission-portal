-- =====================================================================
-- MIGRATION 002: ROW LEVEL SECURITY POLICIES
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profiles Security
-- ---------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_profiles ON public.profiles
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY update_profiles ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- ---------------------------------------------------------------------
-- Groups Security
-- ---------------------------------------------------------------------
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_groups ON public.groups
  FOR SELECT USING (
    is_public = TRUE 
    OR creator_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members 
      WHERE group_id = id AND profile_id = auth.uid()
    )
  );

CREATE POLICY insert_groups ON public.groups
  FOR INSERT WITH CHECK (auth.uid() = creator_id);

CREATE POLICY update_delete_groups ON public.groups
  FOR ALL USING (
    auth.uid() = creator_id 
    OR EXISTS (
      SELECT 1 FROM public.group_members 
      WHERE group_id = id AND profile_id = auth.uid() AND role = 'admin'
    )
  );

-- ---------------------------------------------------------------------
-- Group Members Security
-- ---------------------------------------------------------------------
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_group_members ON public.group_members
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY insert_group_members ON public.group_members
  FOR INSERT WITH CHECK (auth.uid() = profile_id);

CREATE POLICY update_group_members ON public.group_members
  FOR UPDATE USING (
    auth.uid() = profile_id 
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_members.group_id AND gm.profile_id = auth.uid() AND gm.role = 'admin'
    )
  );

CREATE POLICY delete_group_members ON public.group_members
  FOR DELETE USING (
    auth.uid() = profile_id 
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_members.group_id AND gm.profile_id = auth.uid() AND gm.role = 'admin'
    )
  );

-- ---------------------------------------------------------------------
-- Ideas Security
-- ---------------------------------------------------------------------
ALTER TABLE public.ideas ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_ideas ON public.ideas
  FOR SELECT USING (status = 'published' OR auth.uid() = author_id);

CREATE POLICY insert_ideas ON public.ideas
  FOR INSERT WITH CHECK (auth.uid() = author_id);

CREATE POLICY update_delete_ideas ON public.ideas
  FOR ALL USING (auth.uid() = author_id);

-- ---------------------------------------------------------------------
-- Messages Security
-- ---------------------------------------------------------------------
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_messages ON public.messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY insert_messages ON public.messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY update_messages ON public.messages
  FOR UPDATE USING (auth.uid() = receiver_id);

-- ---------------------------------------------------------------------
-- Assets Security
-- ---------------------------------------------------------------------
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_assets ON public.assets
  FOR SELECT USING (
    uploader_id = auth.uid()
    OR group_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = assets.group_id AND profile_id = auth.uid()
    )
  );

CREATE POLICY insert_assets ON public.assets
  FOR INSERT WITH CHECK (auth.uid() = uploader_id);

CREATE POLICY update_delete_assets ON public.assets
  FOR ALL USING (
    uploader_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = assets.group_id AND profile_id = auth.uid() AND role = 'admin'
    )
  );
