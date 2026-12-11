// Supabase Edge Function (runs on Deno). Deploy with: npm run deploy:functions
// Every AI job goes through here, so the key never reaches the app.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { encodeBase64 } from 'jsr:@std/encoding@1/base64';

import { askOpenAI } from '../_shared/openai.ts';
import { handleRead } from './handler.ts';

const SYMPTOMS = [
  'Running warm',
  "Won't turn on",
  'Leaking',
  'Odd noise',
  'Error on display',
  'Something else',
];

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
      ask: askOpenAI,
      async report(id) {
        const { data, error } = await supabase
          .from('problem_reports')
          .select(
            `symptom, detail, steps_done, photo_path,
             equipment:equipment!problem_reports_equipment_id_org_id_fkey(name, model, type,
               purchased_on, location:locations!equipment_location_id_org_id_fkey(address))`,
          )
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        if (!data) return null;
        const machine = data.equipment as unknown as Record<string, unknown>;
        const steps = (data.steps_done ?? []) as { title: string; done: boolean }[];
        let photo;
        if (data.photo_path) {
          const file = await supabase.storage.from('equipment-files').download(data.photo_path);
          if (file.data) {
            photo = {
              data: encodeBase64(new Uint8Array(await file.data.arrayBuffer())),
              mimeType: file.data.type || 'image/jpeg',
            };
          }
        }
        return {
          facts: {
            machine,
            reported: SYMPTOMS[data.symptom],
            notes: data.detail,
            stepsAlreadyTried: steps.filter((s) => s.done).map((s) => s.title),
          },
          photo,
        };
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
