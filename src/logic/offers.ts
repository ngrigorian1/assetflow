// Replies from companies: how they are sorted and described (SPEC 6.6, 15.6).
import { formatMoney } from './money';
import { addDays } from './today';

export type Offer = {
  quoteId: string;
  providerId: string;
  company: string;
  /** Null when no price could be read: "Replied. Read the email." */
  priceCents: number | null;
  fee: string | null;
  /** The company's earliest visit: "Sat, afternoon" or "Today, 4 to 6 pm". */
  visit: string | null;
  terms: string | null;
};

export type Sort = 'lowest' | 'soonest';

const GENERIC = new Set(
  'service services co co. company refrigeration systems repair repairs restaurant burbank inc inc. llc'.split(
    ' ',
  ),
);

/** "Arctic Service Co." becomes "Arctic", "Valley Cold Systems" becomes "Valley Cold". */
export function shortName(name: string): string {
  const words = name.trim().split(/\s+/);
  const kept = words.filter((w) => !GENERIC.has(w.toLowerCase()));
  return (kept.length ? kept : words).slice(0, 2).join(' ');
}

/** "Sat, afternoon" becomes "Sat afternoon". */
export const shortVisit = (visit: string) => visit.replace(',', '');

/** "$30 visit fee + $150 first hour" becomes "$30 visit + $150/hr". */
export const shortFee = (fee: string) =>
  fee
    .split(',')[0]!
    .replace(' visit fee', ' visit')
    .replace(' call-out', '')
    .replace(' first hour', '/hr');

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** The day a visit falls on, or null if the words don't say. */
export function visitDate(visit: string | null, today: Date): Date | null {
  const text = visit?.trim().toLowerCase() ?? '';
  const iso = /^\d{4}-\d{2}-\d{2}/.exec(text)?.[0];
  if (iso) return new Date(`${iso}T00:00:00Z`);
  if (text.startsWith('today')) return today;
  if (text.startsWith('tomorrow')) return addDays(today, 1);
  const weekday = WEEKDAYS.findIndex((day) => new RegExp(`^${day}[a-z]*\\b`).test(text));
  if (weekday < 0) return null;
  return addDays(today, (weekday - today.getUTCDay() + 7) % 7 || 7);
}

/** Roughly what hour of the day, so two visits on one day can be ordered. */
function visitHour(visit: string): number {
  if (/morning/i.test(visit)) return 9;
  if (/afternoon/i.test(visit)) return 14;
  const range = /(\d{1,2})\s*to\s*\d{1,2}\s*pm/i.exec(visit);
  return range ? (Number(range[1]) % 12) + 12 : 12;
}

function soonness(offer: Offer, today: Date): number {
  const day = visitDate(offer.visit, today);
  return day ? day.getTime() + visitHour(offer.visit!) * 3_600_000 : Infinity;
}

/** Replies without a price always go last. */
export function sortOffers(offers: Offer[], sort: Sort, today: Date): Offer[] {
  const value = (o: Offer) => (sort === 'lowest' ? (o.priceCents ?? Infinity) : soonness(o, today));
  return [...offers].sort(
    (a, b) =>
      Number(a.priceCents === null) - Number(b.priceCents === null) || compare(value(a), value(b)),
  );
}

const compare = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);

export function lowestPrice(offers: Pick<Offer, 'priceCents'>[]): number | null {
  const prices = offers.flatMap((o) => (o.priceCents === null ? [] : [o.priceCents]));
  return prices.length ? Math.min(...prices) : null;
}

export const priced = (offers: Offer[]) => offers.filter((o) => o.priceCents !== null);

/** The Repairs row: "2 prices in. Lowest is $180." */
export function pricesLine(offers: Pick<Offer, 'priceCents'>[]): string {
  const lowest = lowestPrice(offers);
  if (lowest === null) return 'Waiting for replies';
  const n = offers.filter((o) => o.priceCents !== null).length;
  return `${n} ${n === 1 ? 'price' : 'prices'} in. Lowest is ${formatMoney(lowest)}.`;
}

/** The line under the progress bar on Job. A logger never gets prices. */
export function jobSummary(input: {
  isAdmin: boolean;
  sent: number;
  replied: number;
  offers: Pick<Offer, 'priceCents'>[];
}): string {
  const { isAdmin, sent, replied, offers } = input;
  if (!sent) {
    return isAdmin
      ? 'Nothing sent yet.'
      : 'Your manager has been told. Companies will be emailed soon.';
  }
  if (!replied) {
    return `Emailed ${sent} ${sent === 1 ? 'company' : 'companies'}. Watching your inbox for replies.`;
  }
  const lowest = lowestPrice(offers);
  const count = `${replied} of ${sent} replied.`;
  return lowest === null ? count : `${count} Lowest is ${formatMoney(lowest)}.`;
}

export function compareLabel(offers: Offer[]): string {
  const n = priced(offers).length;
  if (!n) return 'Waiting for the first reply';
  return `Compare ${n} ${n === 1 ? 'price' : 'prices'}`;
}

export const offersSubtitle = (replies: number, sort: Sort) =>
  `${replies} ${replies === 1 ? 'reply' : 'replies'} · sorted by ${
    sort === 'lowest' ? 'lowest price' : 'soonest visit'
  }`;

export const REPAIR_STEPS = ['Reported', 'Quotes', 'Booked', 'Fixed'] as const;

/** 1 reported, 2 request sent, 3 approved (even once the invoice is in), 4 invoice attached. */
export function repairStage(requestStatus: string | null): 1 | 2 | 3 | 4 {
  if (requestStatus === 'sent' || requestStatus === 'replied') return 2;
  if (requestStatus === 'approved' || requestStatus === 'invoiced') return 3;
  if (requestStatus === 'fixed' || requestStatus === 'closed') return 4;
  return 1;
}
