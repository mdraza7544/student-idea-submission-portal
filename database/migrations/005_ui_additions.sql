-- =====================================================================
-- MIGRATION 005: NOTIFICATION SYSTEM & AUTOMATION TRIGGERS
-- =====================================================================

-- ---------------------------------------------------------------------
-- Notifications Table
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('new_idea', 'new_message', 'group_join', 'system')) DEFAULT 'system',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE NOT NULL,
  reference_id TEXT, -- Store links to dynamic content (e.g. idea ID, message ID)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ---------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS select_own_notifications ON public.notifications;
CREATE POLICY select_own_notifications ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS update_own_notifications ON public.notifications;
CREATE POLICY update_own_notifications ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS delete_own_notifications ON public.notifications;
CREATE POLICY delete_own_notifications ON public.notifications
  FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Automation Triggers
-- ---------------------------------------------------------------------

-- Trigger Function: Notify other students when an idea is published
CREATE OR REPLACE FUNCTION public.notify_on_idea_published()
RETURNS TRIGGER AS $$
DECLARE
  author_name TEXT;
BEGIN
  -- Execute notification dispatch only if status is 'published'
  -- and it is either a new idea insertion or an update that transitioned the status to 'published'
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
    -- Get the author's full name or username
    SELECT COALESCE(full_name, username, 'A student') INTO author_name
    FROM public.profiles
    WHERE id = NEW.author_id;

    -- Create notifications for all students except the author
    INSERT INTO public.notifications (user_id, type, title, content, reference_id)
    SELECT 
      id, 
      'new_idea', 
      'New Idea Submitted', 
      author_name || ' published a new idea: ' || NEW.title, 
      NEW.id::TEXT
    FROM public.profiles
    WHERE id <> NEW.author_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Execute when an idea is created or updated
CREATE OR REPLACE TRIGGER trigger_on_idea_published
  AFTER INSERT OR UPDATE OF status ON public.ideas
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_idea_published();

-- Trigger Function: Notify recipient when a direct message is sent
CREATE OR REPLACE FUNCTION public.notify_on_new_message()
RETURNS TRIGGER AS $$
DECLARE
  sender_name TEXT;
BEGIN
  -- Get the sender's full name or username
  SELECT COALESCE(full_name, username, 'Someone') INTO sender_name
  FROM public.profiles
  WHERE id = NEW.sender_id;

  -- Insert notification for the receiver
  INSERT INTO public.notifications (user_id, type, title, content, reference_id)
  VALUES (
    NEW.receiver_id,
    'new_message',
    'New Chat Message',
    'You received a new message from ' || sender_name,
    NEW.id::TEXT
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Execute when a message is inserted
CREATE OR REPLACE TRIGGER trigger_on_new_message
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_new_message();

-- Trigger Function: Notify group creator when a classmate joins their group
CREATE OR REPLACE FUNCTION public.notify_on_group_join()
RETURNS TRIGGER AS $$
DECLARE
  joiner_name TEXT;
  group_creator_id UUID;
  grp_name TEXT;
BEGIN
  -- Get the joiner's name
  SELECT COALESCE(full_name, username, 'A student') INTO joiner_name
  FROM public.profiles
  WHERE id = NEW.profile_id;

  -- Get the group's name and creator
  SELECT creator_id, name INTO group_creator_id, grp_name
  FROM public.groups
  WHERE id = NEW.group_id;

  -- Insert a notification for the group creator if the joiner is not the creator
  IF group_creator_id IS NOT NULL AND NEW.profile_id <> group_creator_id THEN
    INSERT INTO public.notifications (user_id, type, title, content, reference_id)
    VALUES (
      group_creator_id,
      'group_join',
      'New Group Collaborator',
      joiner_name || ' joined your group: ' || grp_name,
      NEW.group_id::TEXT
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Execute when a new member is added to a group
CREATE OR REPLACE TRIGGER trigger_on_group_join
  AFTER INSERT ON public.group_members
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_group_join();

-- Trigger Function: Notify the author of an idea when it is published (approved)
CREATE OR REPLACE FUNCTION public.notify_author_on_idea_published()
RETURNS TRIGGER AS $$
BEGIN
  -- Notify the author if the status becomes published and was previously draft
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
    INSERT INTO public.notifications (user_id, type, title, content, reference_id)
    VALUES (
      NEW.author_id,
      'new_idea',
      'Idea Approved & Published',
      'Your idea "' || NEW.title || '" has been approved and published to the global feed!',
      NEW.id::TEXT
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Execute when an idea's status changes
CREATE OR REPLACE TRIGGER trigger_on_idea_approved
  AFTER INSERT OR UPDATE OF status ON public.ideas
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_author_on_idea_published();

-- ---------------------------------------------------------------------
-- Realtime Subscriptions
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END
$$;
