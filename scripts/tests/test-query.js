import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://vnpgexkhtshzhgerpmac.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZucGdleGtodHNoemhnZXJwbWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0NjUxNjMsImV4cCI6MjA5NTA0MTE2M30.Lg_t5gKnq4NIdnDyWcXhiXAawevWfU_WdNlAtYAbMl8';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testFetch() {
  const userId = 'd9585c4b-778b-4925-9940-0532acd047d4';
  console.log('Testing fetchProfile query for user:', userId);
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  console.log('Result:', { data, error });
}

testFetch();
