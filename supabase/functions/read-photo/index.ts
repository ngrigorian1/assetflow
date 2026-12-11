// Supabase Edge Function (runs on Deno). Deploy with: npm run deploy:functions
// Every AI job goes through here, so the key never reaches the app.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleRead } from './handler.ts';

const publishable = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
const publicKey =
  Deno.env.get('SUPABASE_ANON_KEY') ?? (publishable ? JSON.parse(publishable).default : undefined);

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ error: 'signed_out' }, { status: 401 });
  // Acts as the caller, so the database decides whether they may use the AI.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publicKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  });

  try {
    const result = await handleRead(await request.json(), {
      async claim() {
        const { data, error } = await supabase.rpc('claim_ai_call');
        if (error) throw error;
        return data === true;
      },
      async ask(body) {
        const response = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${Deno.env.get('AI_API_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(28_000),
        });
        if (!response.ok) {
          // OpenAI's error code only ("invalid_api_key"): never what was sent.
          const failure = await response.json().catch(() => null);
          throw { code: `openai_${response.status}_${failure?.error?.code ?? 'unknown'}` };
        }
        return response.json();
      },
    });
    return Response.json(result.body, { status: result.status });
  } catch (error) {
    // Log the kind of failure only: never the photo, email or notes.
    const code = (error as { code?: string }).code ?? 'unknown';
    console.error('read-photo failed', code);
    return Response.json({ error: 'server' }, { status: code === '42501' ? 403 : 500 });
  }
});
