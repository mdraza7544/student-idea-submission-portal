-- =====================================================================
-- MIGRATION 004: SEED DATA (DEVELOPMENT RUN ONLY)
-- =====================================================================

-- To run this seed file successfully:
-- 1. Create two auth accounts via your portal application's sign-up page (or Supabase Dashboard).
-- 2. Grab their User IDs (UUIDs) from the auth.users table.
-- 3. Replace the placeholder UUIDs below with those actual user IDs.

DO $$
DECLARE
  -- PLACEHOLDER UUIDs - REPLACE THESE WITH GENUINE auth.users RECORD UUIDs
  alice_id UUID := '00000000-0000-0000-0000-000000000000';
  bob_id   UUID := '00000000-0000-0000-0000-000000000000';
  
  -- Temp ID storage for seed links
  seeded_group_id UUID;
BEGIN
  -- Safety Check: If the developer hasn't replaced the placeholders, abort silently to prevent build failures.
  IF alice_id = '00000000-0000-0000-0000-000000000000' OR bob_id = '00000000-0000-0000-0000-000000000000' THEN
    RAISE NOTICE 'MIGRATION 004: Seed script skipped. Replace placeholders with genuine user UUIDs to load mock data.';
    RETURN;
  END IF;

  -- 1. Seed Profiles manually if triggers haven't already fired (just in case)
  INSERT INTO public.profiles (id, username, full_name, role)
  VALUES 
    (alice_id, 'alice_smith', 'Alice Smith', 'admin')
  ON CONFLICT (id) DO UPDATE 
  SET role = 'admin', full_name = 'Alice Smith';

  INSERT INTO public.profiles (id, username, full_name, role)
  VALUES 
    (bob_id, 'bob_jones', 'Bob Jones', 'member')
  ON CONFLICT (id) DO UPDATE 
  SET full_name = 'Bob Jones';

  -- 2. Seed a public Collaboration Group
  INSERT INTO public.groups (name, description, creator_id, is_public)
  VALUES ('AI Innovation Lab', 'A research collective focused on building cutting-edge open-source AI tools.', alice_id)
  RETURNING id INTO seeded_group_id;

  -- 3. Add members to the group
  INSERT INTO public.group_members (group_id, profile_id, role)
  VALUES 
    (seeded_group_id, alice_id, 'admin'),
    (seeded_group_id, bob_id, 'member')
  ON CONFLICT DO NOTHING;

  -- 4. Seed Ideas (with tags)
  INSERT INTO public.ideas (title, description, content, author_id, status, tags, group_id)
  VALUES
    (
      'Automated Campus Shuttle Tracker', 
      'A real-time GPS tracking solution for campus bus loops.', 
      'Using low-cost GPS sensors connected to Raspberry Pis, we can transmit telemetry coordinates over LoRaWAN to a central server and map shuttle paths dynamically.',
      bob_id,
      'published',
      ARRAY['iot', 'hardware', 'campus_life'],
      seeded_group_id
    ),
    (
      'Distributed Student Ledger System', 
      'A Web3 utility to reward peer tutoring on campus.', 
      'Students receive non-transferable reward tokens when they complete confirmed tutoring sheets. These can be exchanged for meal plans or textbook credits.',
      alice_id,
      'published',
      ARRAY['blockchain', 'web3', 'education'],
      NULL -- Independent idea
    ),
    (
      'AI Classroom Transcription tool', 
      'An automated tool that records, transcribes, and outlines class lectures.', 
      'This draft proposes using Whisper models to generate highly accurate lecture transcripts with automatic semantic section outlining.',
      alice_id,
      'draft',
      ARRAY['ai', 'productivity', 'education'],
      seeded_group_id
    );

  -- 5. Seed Messages
  INSERT INTO public.messages (sender_id, receiver_id, content, is_read)
  VALUES
    (bob_id, alice_id, 'Hey Alice! I just uploaded my initial proposal for the Shuttle Tracker. Let me know what you think!', FALSE),
    (alice_id, bob_id, 'That looks fantastic, Bob! I love the LoRaWAN integration. Let us schedule a group call tomorrow.', TRUE);

  -- 6. Seed Group Assets
  INSERT INTO public.assets (name, s3_url, file_type, uploader_id, group_id, category)
  VALUES
    ('raspberry_pi_shuttle_schematic.pdf', 'https://placeholder-url.supabase.co/storage/v1/object/public/assets/uploads/seed-shuttle-schematic.pdf', 'application/pdf', bob_id, seeded_group_id, 'project_files'),
    ('lorawan_frequency_specifications.txt', 'https://placeholder-url.supabase.co/storage/v1/object/public/assets/uploads/seed-lorawan-specs.txt', 'text/plain', alice_id, seeded_group_id, 'documents');

  RAISE NOTICE 'MIGRATION 004: Mock seed data successfully loaded!';
END;
$$;
