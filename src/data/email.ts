// Every email the app sends goes through here. In demo mode, nothing is really sent to a
// made-up demo company, or about a repair that was started with the "DEMO" button.
import * as Crypto from 'expo-crypto';

import { integrations } from '@/integrations';
import type { EmailInput, EmailResult } from '@/integrations/types';
import { isDemo } from '@/logic/demo';

import { getSupabase } from './supabase';

const PRETEND = 'demo-';

/** An email that goes nowhere. The id marks it, so later emails about the repair do too. */
export const pretendEmail = async (): Promise<EmailResult> => ({
  messageId: `${PRETEND}${Crypto.randomUUID()}`,
});

async function startedAsPretend(requestId: string): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from('messages')
    .select('id')
    .eq('request_id', requestId)
    .like('provider_message_id', `${PRETEND}%`)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

export async function deliverEmail(email: EmailInput): Promise<EmailResult> {
  if (isDemo()) {
    // ".example" addresses can never receive anything.
    if (email.to.toLowerCase().endsWith('.example')) return pretendEmail();
    if (email.requestId && (await startedAsPretend(email.requestId))) return pretendEmail();
  }
  return integrations.sendEmail(email);
}
