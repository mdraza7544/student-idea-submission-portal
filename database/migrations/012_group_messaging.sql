-- =====================================================================
-- MIGRATION 012: GROUP MESSAGING & ROLE UPDATES
-- =====================================================================

-- 1. Add group_id to messages
ALTER TABLE public.messages 
ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE;

-- 2. Make receiver_id optional
ALTER TABLE public.messages
ALTER COLUMN receiver_id DROP NOT NULL;

-- 3. Add check constraint to ensure message is either DM or Group message (not both, not neither)
-- We'll drop it first if it exists to make it idempotent
ALTER TABLE public.messages
DROP CONSTRAINT IF EXISTS check_message_target;

ALTER TABLE public.messages
ADD CONSTRAINT check_message_target
CHECK (
  (receiver_id IS NOT NULL AND group_id IS NULL) OR 
  (receiver_id IS NULL AND group_id IS NOT NULL)
);

-- Note: Realtime is already enabled on 'messages' table from MIGRATION 003,
-- so any new columns are automatically streamed.
