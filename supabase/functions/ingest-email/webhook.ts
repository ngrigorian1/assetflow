// The Deno side of a real inbound email: Resend, the database (as the server) and the AI.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { decodeBase64, encodeBase64 } from 'jsr:@std/encoding@1/base64';

import { askOpenAI } from '../_shared/openai.ts';
import { handleRead } from '../read-photo/handler.ts';
import {
  handleInbound,
  verifySignature,
  type Attachment,
  type InboundStore,
  type Match,
} from './inbound.ts';

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
const serviceKey =
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  (secretKeys ? JSON.parse(secretKeys).default : undefined);

async function resend(path: string) {
  const response = await fetch(`https://api.resend.com${path}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw { code: `resend_${response.status}` };
  return response.json();
}

async function read(input: Record<string, unknown>) {
  const result = await handleRead(input, { claim: async () => true, ask: askOpenAI });
  if (result.status !== 200) throw { code: `read_${result.status}` };
  return result.body;
}

const READABLE = /^(application\/pdf|image\/(jpeg|png|webp))$/;
const MAX_BYTES = 10 * 1024 * 1024;

function store(): InboundStore {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, {
    auth: { persistSession: false },
  });
  const check = <T>(result: { data: T; error: unknown }): T => {
    if (result.error) throw result.error;
    return result.data;
  };
  const saveMessage = async ({ request, company }: Match, text: string, emailId: string) => {
    check(
      await db.from('messages').insert({
        org_id: request.orgId,
        request_id: request.requestId,
        provider_id: company.id,
        direction: 'in',
        body: text,
        provider_message_id: emailId,
      }),
    );
  };

  return {
    async candidates() {
      const rows = check(
        await db
          .from('repair_requests')
          .select(
            `id, status, org_id,
             equipment:equipment!repair_requests_equipment_id_org_id_fkey(name, location_id),
             recipients:request_recipients!request_recipients_request_id_org_id_fkey(
               provider:providers!request_recipients_provider_id_org_id_fkey(id, name, email))`,
          )
          .in('status', ['sent', 'replied', 'approved', 'invoiced'])
          .order('created_at', { ascending: false })
          .limit(500),
      ) as unknown as {
        id: string;
        status: string;
        org_id: string;
        equipment: { name: string; location_id: string };
        recipients: { provider: { id: string; name: string; email: string } }[];
      }[];
      return rows.map((r) => ({
        requestId: r.id,
        status: r.status,
        orgId: r.org_id,
        locationId: r.equipment.location_id,
        machineName: r.equipment.name,
        companies: r.recipients.map((x) => x.provider),
      }));
    },
    async fetch(emailId) {
      const email = await resend(`/emails/receiving/${encodeURIComponent(emailId)}`);
      const attachments: Attachment[] = [];
      if (email.attachments?.length) {
        const listed = await resend(`/emails/receiving/${encodeURIComponent(emailId)}/attachments`);
        for (const file of listed.data) {
          if (!READABLE.test(file.content_type) || file.size > MAX_BYTES) continue;
          const download = await fetch(file.download_url);
          if (!download.ok) throw { code: 'attachment_download' };
          attachments.push({
            filename: file.filename,
            mimeType: file.content_type,
            data: encodeBase64(new Uint8Array(await download.arrayBuffer())),
          });
        }
        // The PDF is the likelier invoice than a logo in a signature.
        attachments.sort((a) => (a.mimeType === 'application/pdf' ? -1 : 1));
      }
      const plain = email.text ?? String(email.html ?? '').replace(/<[^>]+>/g, ' ');
      return { text: plain, attachments };
    },
    async seen(emailId) {
      const rows = check(
        await db.from('messages').select('id').eq('provider_message_id', emailId).limit(1),
      );
      return !!rows?.length;
    },
    saveMessage,
    async readReply(text, machineName) {
      return (await read({ task: 'reply', emailText: text, context: { machineName } })) as never;
    },
    async recordReply(match, text, reply, title) {
      const { request, company } = match;
      return check(
        await db.rpc('record_reply', {
          p_request: request.requestId,
          p_provider: company.id,
          p_text: text,
          p_price_cents: reply.priceCents,
          p_fee: reply.feeText,
          p_visit: reply.earliestVisit,
          p_parts: reply.partsIncluded,
          p_terms: reply.terms,
          p_needs_reading: reply.needsHumanReading,
          p_follow_up_answer: null,
          p_title: title,
          p_body: 'Read the email.',
        }),
      ) as boolean;
    },
    async readInvoice(file) {
      return (await read({
        task: 'invoice',
        file: { data: file.data, mimeType: file.mimeType },
      })) as never;
    },
    async saveInvoice({ request }, bill, file, title) {
      const id = check(
        await db.rpc('receive_invoice', {
          p_request: request.requestId,
          p_number: bill.invoiceNumber,
          p_date: bill.date ?? new Date().toISOString().slice(0, 10),
          p_lines: bill.lines.map((l) => ({ label: l.label, cents: l.amountCents })),
          p_total: bill.totalCents,
          p_title: title,
          p_body: `Matched to ${request.machineName}`,
        }),
      ) as string;
      check(
        await db.storage
          .from('equipment-files')
          .upload(
            `${request.orgId}/${request.locationId}/invoice-${id}.pdf`,
            decodeBase64(file.data),
            {
              contentType: file.mimeType,
              upsert: true,
            },
          ),
      );
    },
  };
}

export async function handleWebhook(request: Request): Promise<Response> {
  const body = await request.text();
  const genuine = await verifySignature(
    Deno.env.get('RESEND_WEBHOOK_SECRET') ?? '',
    {
      id: request.headers.get('svix-id'),
      timestamp: request.headers.get('svix-timestamp'),
      signature: request.headers.get('svix-signature'),
    },
    body,
    Math.floor(Date.now() / 1000),
  );
  if (!genuine) return Response.json({ ok: false }, { status: 401 });
  try {
    const outcome = await handleInbound(JSON.parse(body), store());
    console.log('ingest-email', outcome);
    return Response.json({ ok: true, outcome });
  } catch (error) {
    // The kind of failure only: never the email. Resend will try again.
    console.error('ingest-email failed', (error as { code?: string }).code ?? 'unknown');
    return Response.json({ ok: false }, { status: 500 });
  }
}
