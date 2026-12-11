// What Home says needs you (SPEC 8), most urgent first.
import type { Symptom } from '@/integrations/types';

import { machineNoun } from './coverageQuestion';
import { daysUntil } from './dates';
import { alertTitle } from './invoice';
import { pricesLine, shortName, shortVisit } from './offers';
import { symptomText } from './report';
import { statusText, type Occurrence } from './upkeep';

export type AttentionReport = {
  id: string;
  machineName: string;
  locationName: string;
  symptom: Symptom;
  detail: string | null;
  reportedBy: string;
  request: {
    id: string;
    status: string;
    prices: (number | null)[];
    booking: { company: string; visit: string | null } | null;
  } | null;
};

export type AttentionInvoice = {
  id: string;
  machine: { name: string };
  overByCents: number;
  /** Already in the machine's history. */
  attached: boolean;
};

export type AttentionState = {
  reports: AttentionReport[];
  /** Invoices not yet accepted. Admins only. */
  invoices: AttentionInvoice[];
  /** Finished repairs nobody has rated. Admins only. */
  reviews: { requestId: string; company: string }[];
  /** Every upkeep repeat from the Schedule. */
  upkeep: Occurrence[];
  today: Date;
  showLocation: boolean;
};

export type Attention = {
  key: string;
  /** Picks the icon. What went wrong does not change it. */
  kind: 'invoice' | 'repair' | 'late' | 'technician' | 'review' | 'brief';
  title: string;
  sub: string;
  /** "2 days late", "In 3 days". */
  status?: string;
  to: { pathname: string; params?: Record<string, string> };
};

type Person = { id: string; role: 'admin' | 'logger' };

const SOON_DAYS = 3;

/** The line that says how far along a report is (SPEC 15.6). */
export function reportStage(request: AttentionReport['request'], forLogger: boolean): string {
  const booking = request?.booking;
  if (booking) {
    const who = shortName(booking.company);
    const when = booking.visit ? shortVisit(booking.visit) : null;
    if (forLogger) return when ? `${who} comes ${when}.` : `${who} is booked.`;
    return when ? `${who} · ${when}` : who;
  }
  if (forLogger) {
    return request ? 'Your manager is comparing prices.' : 'Your manager has been told.';
  }
  return request
    ? pricesLine(request.prices.map((priceCents) => ({ priceCents })))
    : 'Ready for quotes';
}

const WAITING = ['draft', 'sent', 'replied'];

/** In the order of the symptom chips. Anything typed in is quoted as it is. */
const PHRASES = [
  'is running warm',
  'won’t turn on',
  'is leaking',
  'is making an odd noise',
  'is showing an error',
];

function repairTitle(r: AttentionReport): string {
  const phrase = PHRASES[r.symptom];
  return phrase
    ? `${r.machineName} ${phrase}`
    : `${r.machineName}: ${symptomText(r.symptom, r.detail)}`;
}

/** The admin reads how many prices are in; the amounts wait until the repair is opened. */
function adminStage(request: AttentionReport['request']): string {
  const priced = request?.prices.filter((price) => price !== null).length ?? 0;
  if (priced && !request?.booking) return `${priced} ${priced === 1 ? 'price' : 'prices'} in`;
  return reportStage(request, false);
}

function invoiceRow(invoice: AttentionInvoice): Attention | null {
  const to = {
    pathname: invoice.attached ? `/price-check/${invoice.id}` : `/invoice/${invoice.id}`,
  };
  if (invoice.overByCents > 0) {
    return {
      key: `invoice-${invoice.id}`,
      kind: 'invoice',
      title: alertTitle(invoice.machine.name, invoice.overByCents),
      sub: 'Check it before you pay.',
      to,
    };
  }
  if (invoice.attached) return null;
  return {
    key: `invoice-${invoice.id}`,
    kind: 'invoice',
    title: 'An invoice arrived by email',
    sub: `Review it and attach it to the ${machineNoun(invoice.machine.name)}.`,
    to,
  };
}

export function needsYou(user: Person, state: AttentionState) {
  const { today, showLocation } = state;
  const isAdmin = user.role === 'admin';
  const now = today.toISOString().slice(0, 10);
  const where = (machine: string, location: string) =>
    showLocation ? `${machine} · ${location}` : machine;

  const invoices = isAdmin ? state.invoices.flatMap((i) => invoiceRow(i) ?? []) : [];

  // The admin has something to do until a company is booked. A logger follows their own.
  const reports: Attention[] = state.reports
    .filter((r) =>
      isAdmin ? !r.request || WAITING.includes(r.request.status) : r.reportedBy === user.id,
    )
    .map((r): Attention => ({
      key: `report-${r.id}`,
      kind: 'repair',
      title: isAdmin ? repairTitle(r) : `${r.machineName}: report open`,
      sub: [
        isAdmin && showLocation ? r.locationName : null,
        isAdmin ? adminStage(r.request) : reportStage(r.request, true),
      ]
        .filter(Boolean)
        .join(' · '),
      to: {
        pathname: r.request
          ? `/job/${r.request.id}`
          : isAdmin
            ? `/request-service/${r.id}`
            : `/job/${r.id}`,
      },
    }));

  // A job someone has already acted on (booked, or companies asked) needs nothing.
  const open = state.upkeep.filter(
    (o) => !o.booked && !o.finding && (isAdmin || o.task.assigneeId === user.id),
  );
  const overdue: Attention[] = open
    .filter((o) => o.date < now)
    .map((o): Attention => ({
      key: o.key,
      kind: 'late',
      title: o.task.title,
      sub: where(o.task.equipmentName, o.task.locationName),
      status: statusText(o, today) ?? undefined,
      to: { pathname: '/schedule' },
    }));
  const technician: Attention[] = isAdmin
    ? open
        .filter((o) => o.flagged && o.date >= now && daysUntil(o.date, today) <= SOON_DAYS)
        .map((o): Attention => ({
          key: o.key,
          kind: 'technician',
          title: o.task.title,
          sub: `${where(o.task.equipmentName, o.task.locationName)} · Needs a technician`,
          status: statusText(o, today) ?? undefined,
          to: { pathname: '/request-service/[id]', params: { id: o.task.id, upkeep: '1' } },
        }))
    : [];

  const reviews: Attention[] = isAdmin
    ? state.reviews.map((r): Attention => ({
        key: `review-${r.requestId}`,
        kind: 'review',
        title: `How was ${shortName(r.company)}?`,
        sub: 'Rate their visit',
        to: { pathname: `/review/${r.requestId}` },
      }))
    : [];

  // From the booking until the invoice arrives.
  const briefs: Attention[] = isAdmin
    ? state.reports
        .filter((r) => r.request?.status === 'approved')
        .map((r): Attention => ({
          key: `brief-${r.id}`,
          kind: 'brief',
          title: 'Your service brief is ready',
          sub: 'Read it before the technician arrives.',
          to: { pathname: `/brief/${r.request!.id}` },
        }))
    : [];

  const rows = [...invoices, ...reports, ...overdue, ...technician, ...reviews, ...briefs];
  return { rows, status: statusLine(rows.length) };
}

export function statusLine(count: number): string {
  if (count === 0) return 'You’re all caught up';
  return `${count} ${count === 1 ? 'thing' : 'things'} to take care of`;
}
