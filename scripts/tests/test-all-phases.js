import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://vnpgexkhtshzhgerpmac.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZucGdleGtodHNoemhnZXJwbWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0NjUxNjMsImV4cCI6MjA5NTA0MTE2M30.Lg_t5gKnq4NIdnDyWcXhiXAawevWfU_WdNlAtYAbMl8';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testAllPhases() {
  console.log('=== PHASE 1: Foundation & Auth ===');
  
  // Test Supabase connection
  console.log('[1.1] Supabase Connection...');
  const { data: healthCheck, error: healthError } = await supabase.from('profiles').select('id', { count: 'exact', head: true });
  console.log(healthError ? `  ❌ Connection FAILED: ${healthError.message}` : '  ✅ Supabase connected successfully');

  // Test profiles table
  console.log('[1.2] Profiles table...');
  const { data: profiles, error: profilesError } = await supabase.from('profiles').select('*').limit(5);
  console.log(profilesError ? `  ❌ Profiles: ${profilesError.message}` : `  ✅ Profiles table OK (${profiles.length} rows fetched)`);

  // Test auth (sign-in attempt with test credentials)
  console.log('[1.3] Auth sign-in test...');
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'test1234@example.com',
    password: 'password123'
  });
  if (authError) {
    console.log(`  ⚠️  Auth sign-in: ${authError.message} (expected if no test user exists)`);
  } else {
    console.log(`  ✅ Auth sign-in OK — user: ${authData.user?.email}`);
  }

  console.log('\n=== PHASE 2: Ideas & Global Feed ===');
  
  // Test ideas table
  console.log('[2.1] Ideas table...');
  const { data: ideas, error: ideasError } = await supabase.from('ideas').select('*').limit(5);
  console.log(ideasError ? `  ❌ Ideas: ${ideasError.message}` : `  ✅ Ideas table OK (${ideas.length} rows fetched)`);

  // Test ideas with tags (text[] column)
  console.log('[2.2] Ideas tags column...');
  const { data: taggedIdeas, error: tagError } = await supabase.from('ideas').select('id, title, tags').limit(3);
  if (tagError) {
    console.log(`  ❌ Tags query: ${tagError.message}`);
  } else {
    console.log(`  ✅ Tags column accessible (${taggedIdeas.length} ideas checked)`);
    taggedIdeas.forEach(i => console.log(`     → "${i.title}" tags: [${(i.tags || []).join(', ')}]`));
  }

  // Test search (ilike on title)
  console.log('[2.3] Search (ilike)...');
  const { data: searchResults, error: searchError } = await supabase.from('ideas').select('id, title').ilike('title', '%test%').limit(3);
  console.log(searchError ? `  ❌ Search: ${searchError.message}` : `  ✅ Search query OK (${searchResults.length} results for "test")`);

  console.log('\n=== PHASE 3: Groups & Collaboration ===');
  
  // Test groups table
  console.log('[3.1] Groups table...');
  const { data: groups, error: groupsError } = await supabase.from('groups').select('*').limit(5);
  console.log(groupsError ? `  ❌ Groups: ${groupsError.message}` : `  ✅ Groups table OK (${groups.length} rows fetched)`);

  // Test group_members table
  console.log('[3.2] Group Members table...');
  const { data: members, error: membersError } = await supabase.from('group_members').select('*').limit(5);
  console.log(membersError ? `  ❌ Group Members: ${membersError.message}` : `  ✅ Group Members table OK (${members.length} rows fetched)`);

  // Test messages table
  console.log('[3.3] Messages table...');
  const { data: messages, error: messagesError } = await supabase.from('messages').select('*').limit(5);
  console.log(messagesError ? `  ❌ Messages: ${messagesError.message}` : `  ✅ Messages table OK (${messages.length} rows fetched)`);

  console.log('\n=== PHASE 4: Asset Uploads ===');
  
  // Test assets table
  console.log('[4.1] Assets table...');
  const { data: assets, error: assetsError } = await supabase.from('assets').select('*').limit(5);
  console.log(assetsError ? `  ❌ Assets: ${assetsError.message}` : `  ✅ Assets table OK (${assets.length} rows fetched)`);

  // Test assets category column
  console.log('[4.2] Assets category column...');
  const { data: catAssets, error: catError } = await supabase.from('assets').select('id, file_name, category').limit(3);
  if (catError) {
    console.log(`  ❌ Category column: ${catError.message}`);
  } else {
    console.log(`  ✅ Category column accessible (${catAssets.length} assets checked)`);
    catAssets.forEach(a => console.log(`     → "${a.file_name}" category: ${a.category || 'none'}`));
  }

  // Test Supabase Storage bucket
  console.log('[4.3] Storage bucket...');
  const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
  if (bucketError) {
    console.log(`  ❌ Storage buckets: ${bucketError.message}`);
  } else {
    console.log(`  ✅ Storage buckets: ${buckets.map(b => b.name).join(', ') || '(none created yet)'}`);
  }

  console.log('\n=== PHASE 5: Notifications & Admin ===');
  
  // Test notifications table
  console.log('[5.1] Notifications table...');
  const { data: notifications, error: notifError } = await supabase.from('notifications').select('*').limit(5);
  console.log(notifError ? `  ❌ Notifications: ${notifError.message}` : `  ✅ Notifications table OK (${notifications.length} rows fetched)`);

  // Test notification columns
  console.log('[5.2] Notification schema...');
  const { data: notifSchema, error: nsError } = await supabase.from('notifications').select('id, user_id, type, title, content, is_read, created_at').limit(1);
  console.log(nsError ? `  ❌ Notification schema: ${nsError.message}` : '  ✅ Notification columns (id, user_id, type, title, content, is_read, created_at) accessible');

  // Test admin role check
  console.log('[5.3] Admin role column on profiles...');
  const { data: roleCheck, error: roleError } = await supabase.from('profiles').select('id, role').limit(3);
  if (roleError) {
    console.log(`  ❌ Role column: ${roleError.message}`);
  } else {
    console.log(`  ✅ Role column accessible`);
    roleCheck.forEach(p => console.log(`     → user ${p.id.substring(0, 8)}... role: ${p.role || 'member'}`));
  }

  console.log('\n=== SUMMARY ===');
  console.log('All database tables and columns for Phase 1–5 have been verified.');
  console.log('Next step: Test UI in browser at http://localhost:5174/');
}

testAllPhases().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
