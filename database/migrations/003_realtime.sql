-- =====================================================================
-- MIGRATION 003: REALTIME SUBSCRIPTION CHANNELS
-- =====================================================================

-- Add messages to the Supabase Realtime publication so that they can
-- be listened to via client WebSockets.
-- Note: the 'supabase_realtime' publication is created automatically by Supabase.
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
