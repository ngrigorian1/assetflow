// One repair after it has been sent: who was asked, what they answered, and approving one.
import { integrations } from '@/integrations';
import { formatMoney } from '@/logic/money';
import { shortName, shortVisit, visitDate, type Offer } from '@/logic/offers';
import { today } from '@/logic/today';

import { getReport } from './reports';
import { getSupabase } from './supabase';
import { getAssetFlowEmail } from './team';

export type Job = {
  /** Null while nothing has been sent. */
  requestId: string | null;
  reportId: string | null;
  status: string | null;
  machine: {
    name: string;
    locationId: string;
    locationName: string;
    /** Past repairs, newest first: "2026-06-12: Evaporator fan motor". */
    history: string[];
  };
  companies: { providerId: string; name: string; email: string; replied: boolean }[];
  /** Empty for a logger: the database never gives them prices. */
  offers: Offer[];
  /** The approved company, once there is one. */
  booking: { providerId: string; company: string; visit: string | null } | null;
  chosenQuoteId: string | null;
};

const MACHINE = `equipment:equipment!repair_requests_equipment_id_org_id_fkey(name, location_id,
  location:locations!equipment_location_id_org_id_fkey(name),
  repairs!repairs_equipment_id_org_id_fkey(issue, repaired_on))`;

type RequestRecord = {
  id: string;
  report_id: string | null;
  status: string;
  chosen_quote_id: string | null;
  equipment: {
    name: string;
    location_id: string;
    location: { name: string } | null;
    repairs: { issue: string; repaired_on: string }[];
  };
  recipients: {
    status: string;
    provider: { id: string; name: string; email: string };
  }[];
  quotes: {
    id: string;
    provider_id: string;
    price_cents: number | null;
    fee_text: string | null;
    earliest_visit: string | null;
    terms: string | null;
    created_at: string;
  }[];
  bookings: {
    provider_id: string;
    visit_text: string | null;
    provider: { name: string } | null;
  }[];
};

/** `id` is a request's, or a report's. Null if this person may not see it. */
export async function getJob(id: string): Promise<Job | null> {
  const { data, error } = await getSupabase()
    .from('repair_requests')
    .select(
      `id, report_id, status, chosen_quote_id, ${MACHINE},
       recipients:request_recipients!request_recipients_request_id_org_id_fkey(status,
         provider:providers!request_recipients_provider_id_org_id_fkey(id, name, email)),
       quotes!quotes_request_id_org_id_fkey(id, provider_id, price_cents, fee_text,
         earliest_visit, terms, created_at),
       bookings!bookings_request_id_fkey(provider_id, visit_text,
         provider:providers!bookings_provider_id_org_id_fkey(name))`,
    )
    .or(`id.eq.${id},report_id.eq.${id}`)
    .not('status', 'in', '(draft,closed)')
    .maybeSingle();
  if (error) throw error;
  if (!data) return unsentJob(id);

  const row = data as unknown as RequestRecord;
  const companies = row.recipients.map((r) => ({
    providerId: r.provider.id,
    name: r.provider.name,
    email: r.provider.email,
    replied: r.status === 'replied',
  }));
  const booking = row.bookings[0];
  return {
    requestId: row.id,
    reportId: row.report_id,
    status: row.status,
    machine: {
      name: row.equipment.name,
      locationId: row.equipment.location_id,
      locationName: row.equipment.location?.name ?? '',
      history: row.equipment.repairs
        .map((r) => `${r.repaired_on}: ${r.issue}`)
        .sort()
        .reverse(),
    },
    companies,
    offers: [...row.quotes]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((q) => ({
        quoteId: q.id,
        providerId: q.provider_id,
        company: companies.find((c) => c.providerId === q.provider_id)?.name ?? '',
        priceCents: q.price_cents,
        fee: q.fee_text,
        visit: q.earliest_visit,
        terms: q.terms,
      })),
    booking: booking
      ? {
          providerId: booking.provider_id,
          company: booking.provider?.name ?? '',
          visit: booking.visit_text,
        }
      : null,
    chosenQuoteId: row.chosen_quote_id,
  };
}

async function unsentJob(reportId: string): Promise<Job | null> {
  const report = await getReport(reportId);
  if (!report) return null;
  const { name, locationName, history } = report.machine;
  return {
    requestId: null,
    reportId: report.id,
    status: null,
    // Only a sent repair has anything to book, so the location's id is not needed yet.
    machine: { name, locationId: '', locationName, history },
    companies: [],
    offers: [],
    booking: null,
    chosenQuoteId: null,
  };
}

export type ThreadMessage = {
  id: string;
  providerId: string;
  company: string;
  direction: 'out' | 'in';
  fromAssistant: boolean;
  body: string;
};

/** Oldest first. Only an admin can read emails. */
export async function getThread(
  requestId: string,
  orgId: string,
): Promise<{ from: string; messages: ThreadMessage[] }> {
  const [from, { data, error }] = await Promise.all([
    getAssetFlowEmail(orgId),
    getSupabase()
      .from('messages')
      .select(
        `id, provider_id, direction, from_assistant, body,
         provider:providers!messages_provider_id_org_id_fkey(name)`,
      )
      .eq('request_id', requestId)
      .order('created_at'),
  ]);
  if (error) throw error;
  type Record = {
    id: string;
    provider_id: string;
    direction: 'out' | 'in';
    from_assistant: boolean;
    body: string;
    provider: { name: string } | null;
  };
  return {
    from,
    messages: (data as unknown as Record[]).map((m) => ({
      id: m.id,
      providerId: m.provider_id,
      company: m.provider?.name ?? '',
      direction: m.direction,
      fromAssistant: m.from_assistant,
      body: m.body,
    })),
  };
}

/** Books the company, tells everyone, and sends the emails. */
export async function approveOffer(orgId: string, job: Job, offer: Offer): Promise<void> {
  const short = shortName(offer.company);
  const when = offer.visit ? shortVisit(offer.visit) : null;
  const now = today();
  const { error } = await getSupabase().rpc('approve_quote', {
    p_quote: offer.quoteId,
    p_due_on: (visitDate(offer.visit, now) ?? now).toISOString().slice(0, 10),
    p_booked_title: when ? `${short} is booked for ${when}` : `${short} is booked`,
    p_booked_body: `${job.machine.name} · ${job.machine.locationName}`,
    p_brief_title: 'Your service brief is ready',
    p_brief_body: `One minute to read before ${short} arrives`,
  });
  if (error) throw error;
  await tellCompanies(orgId, job, offer);
}

/**
 * The chosen company gets the approval, the visit and the repair history. The others who
 * replied get a thank you. The repair is already booked, so a failed email does not undo it.
 */
async function tellCompanies(orgId: string, job: Job, chosen: Offer) {
  const { name, locationName, history } = job.machine;
  const subject = `${name} repair, ${locationName}`;
  const toTell = job.companies.filter((c) => c.replied || c.providerId === chosen.providerId);
  await Promise.allSettled(
    toTell.map(async (company) => {
      const isChosen = company.providerId === chosen.providerId;
      const body = isChosen
        ? [
            `We approve your estimate of ${formatMoney(chosen.priceCents!)} for our ${name} in ${locationName}${
              chosen.visit ? `. Visit: ${chosen.visit}` : ''
            }.`,
            history.length ? `Repair history:\n${history.join('\n')}` : null,
            'If the price changes on site, please email us the new total before doing the work.',
          ]
            .filter(Boolean)
            .join('\n\n')
        : `Thank you for your reply about our ${name} in ${locationName}. We have booked another company this time.`;
      const { messageId } = await integrations.sendEmail({
        requestId: job.requestId,
        to: company.email,
        subject,
        body,
        kind: isChosen ? 'booking_confirmation' : 'decline',
      });
      const { error } = await getSupabase().from('messages').insert({
        org_id: orgId,
        request_id: job.requestId,
        provider_id: company.providerId,
        direction: 'out',
        subject,
        body,
        provider_message_id: messageId,
      });
      if (error) throw error;
    }),
  );
}
