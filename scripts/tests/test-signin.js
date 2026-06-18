import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://vnpgexkhtshzhgerpmac.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZucGdleGtodHNoemhnZXJwbWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0NjUxNjMsImV4cCI6MjA5NTA0MTE2M30.Lg_t5gKnq4NIdnDyWcXhiXAawevWfU_WdNlAtYAbMl8';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testSignIn() {
  console.log('Testing signInWithPassword...');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'mdashifraza222@gmail.com',
    password: 'admin1234',
  });

  console.log('SignIn Result:', { 
    user: data?.user?.id, 
    error: error?.message 
  });

  if (data?.user) {
    console.log('Testing fetchProfile...');
    const profileRes = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    
    console.log('Profile Result:', {
      profile: profileRes.data?.id,
      error: profileRes.error?.message
    });
  }
}

testSignIn();
