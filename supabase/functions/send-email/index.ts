// Supabase Edge Function (runs on Deno). Deploy with: npm run deploy:functions
// POST { requestId, to, subject, body, kind }, signed in as an admin.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleSend } from './handler.ts';

const publishable = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
const publicKey =
  Deno.env.get('SUPABASE_ANON_KEY') ?? (publishable ? JSON.parse(publishable).default : undefined);

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ error: 'signed_out' }, { status: 401 });
  // Acts as the caller, so the database decides what they may see.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publicKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  });

  try {
    const admin = await supabase.rpc('is_admin');
    if (admin.error) throw admin.error;
    if (!admin.data) return Response.json({ error: 'forbidden' }, { status: 403 });
    const result = await handleSend(await request.json(), {
      domain: Deno.env.get('EMAIL_DOMAIN')!,
      async find(email) {
        const [companies, organization] = await Promise.all([
          supabase.from('providers').select('id, email'),
          supabase.from('organizations').select('name, assetflow_email').single(),
        ]);
        if (companies.error) throw companies.error;
        if (organization.error) throw organization.error;
        const company = companies.data.find((c) => c.email?.toLowerCase() === email);
        if (!company) return null;
        return {
          providerId: company.id,
          business: organization.data.name,
          mailbox: organization.data.assetflow_email.split('@')[0]!,
        };
      },
      async send(message, idempotencyKey) {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
            'Content-Type': 'application/json',
            ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : null),
          },
          body: JSON.stringify(message),
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) throw { code: `resend_${response.status}` };
        return (await response.json()).id;
      },
    });
    return Response.json(result.body, { status: result.status });
  } catch (error) {
    // Log the kind of failure only: never the email.
    console.error('send-email failed', (error as { code?: string }).code ?? 'unknown');
    return Response.json({ error: 'server' }, { status: 500 });
  }
});
