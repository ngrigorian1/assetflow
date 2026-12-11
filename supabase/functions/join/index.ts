// Supabase Edge Function (runs on Deno). Deploy with: npm run deploy:functions
import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleJoin, type CodeRow, type JoinStore } from './handler.ts';

// Supabase provides these to every function. The secret key never leaves the server.
const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
const secretKey =
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  (secretKeys ? JSON.parse(secretKeys).default : undefined);
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, secretKey, {
  auth: { persistSession: false },
});

const store: JoinStore = {
  async findCode(code) {
    const { data, error } = await supabase
      .from('access_codes')
      .select(
        'used_at, revoked_at, expires_at, location:locations(name), creator:profiles!access_codes_created_by_org_id_fkey(display_name)',
      )
      .eq('code', code)
      .maybeSingle();
    if (error) throw error;
    return data as unknown as CodeRow | null;
  },
  async redeem({ code, name, username, password }) {
    const { error } = await supabase.rpc('redeem_access_code', {
      p_code: code,
      p_name: name,
      p_username: username,
      p_password: password,
    });
    return error ? error.message : null;
  },
};

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  try {
    return Response.json(await handleJoin(await request.json(), store));
  } catch (error) {
    // Log the kind of failure only: never the code, name or password.
    console.error('join failed', (error as { code?: string }).code ?? 'unknown');
    return Response.json({ ok: false, error: 'server' }, { status: 500 });
  }
});
