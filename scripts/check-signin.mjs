// Signs in to your Supabase project as each demo user and counts what they can see.
// Run: npm run check:signin
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const password = process.env.DEMO_PASSWORD || 'assetflow-demo';
const expected = { dana: 9, maria: 5, james: 4 };
let failed = false;

for (const [username, machines] of Object.entries(expected)) {
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const signIn = await supabase.auth.signInWithPassword({
    email: `${username}@login.assetflow.example`,
    password,
  });
  const { data, error } = signIn.error ? signIn : await supabase.from('equipment').select('id');
  const ok = !error && data.length === machines;
  failed ||= !ok;
  console.log(
    ok
      ? `OK    ${username} signed in and sees ${machines} machines`
      : `FAIL  ${username}: ${error ? error.message : `sees ${data.length}, expected ${machines}`}`,
  );
}
process.exit(failed ? 1 : 0);
