// Supabase Edge Function (runs on Deno). Deploy with: npm run deploy:functions
// Real emails: Resend's webhook, checked by its signature.
// By hand: POST { requestId, from, text }, signed in as an admin.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleIngest, type ReplyStore } from './handler.ts';
import { handleWebhook } from './webhook.ts';

const publishable = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
const publicKey =
  Deno.env.get('SUPABASE_ANON_KEY') ?? (publishable ? JSON.parse(publishable).default : undefined);

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (request.headers.has('svix-signature')) return handleWebhook(request);
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ ok: false, error: 'signed_out' }, { status: 401 });
  // Acts as the caller, so the database decides what they may do.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publicKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  });

  const store: ReplyStore = {
    async findCompany(requestId, email) {
      const { data, error } = await supabase
        .from('request_recipients')
        .select('provider:providers!request_recipients_provider_id_org_id_fkey(id, name, email)')
        .eq('request_id', requestId);
      if (error) throw error;
      const asked = data as unknown as { provider: { id: string; name: string; email: string } }[];
      return asked.map((r) => r.provider).find((c) => c.email.toLowerCase() === email) ?? null;
    },
    async record({ requestId, providerId, text, priceCents, title, body }) {
      const { data, error } = await supabase.rpc('record_reply', {
        p_request: requestId,
        p_provider: providerId,
        p_text: text,
        p_price_cents: priceCents,
        p_fee: null,
        p_visit: null,
        p_parts: 'unknown',
        p_terms: null,
        p_needs_reading: priceCents === null,
        p_follow_up_answer: null,
        p_title: title,
        p_body: body,
      });
      if (error) throw error;
      return data as boolean;
    },
  };

  try {
    const result = await handleIngest(await request.json(), store);
    return Response.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    // Log the kind of failure only: never the email.
    const code = (error as { code?: string }).code ?? 'unknown';
    console.error('ingest-email failed', code);
    const status = code === '42501' ? 403 : 500;
    return Response.json({ ok: false, error: 'server' }, { status });
  }
});
