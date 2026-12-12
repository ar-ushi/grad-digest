import { createClient } from '@supabase/supabase-js';
const supabaseUrl = import.meta.env.SUPABASE_URL;
const supabaseKey = import.meta.env.SUPABASE_KEY;

// Local UI preview only. Production builds cannot enable this session.
export const demoSession = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')
  ? { access_token: 'local-demo', user: { id: '00000000-0000-4000-8000-000000000001', email: 'demo@example.com' } }
  : null;

export const supabase = !demoSession && supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : null;
