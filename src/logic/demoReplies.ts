// What companies "answer" in demo mode, priced for an ice machine that has stopped making
// ice (a typical repair is $150 to $450). Already read, so no AI is involved.
import type { QuoteRead } from '@/integrations/types';

type DemoReply = { text: string; read: QuoteRead };

/** `weekday` is two days after today, e.g. "Saturday". */
const replies = (weekday: string): DemoReply[] => [
  {
    text: 'Hi, we can come tomorrow between 9 and 11 am. Our price is $285 all in: the $89 service call, labor, and a new water inlet valve if that is the problem. 90-day guarantee on parts and labor.',
    read: {
      priceCents: 28500,
      feeText: '$89 service call included',
      earliestVisit: 'Tomorrow, 9 to 11 am',
      partsIncluded: 'yes',
      terms: '90-day guarantee on parts and labor',
      needsHumanReading: false,
    },
  },
  {
    text: `We have an opening ${weekday} afternoon. $225 covers the visit, cleaning the water line and the first hour of labor. Parts up to $60 are included. 30-day labor guarantee.`,
    read: {
      priceCents: 22500,
      feeText: 'Visit and first hour included',
      earliestVisit: `${weekday} afternoon`,
      partsIncluded: 'up_to_amount',
      terms: '30-day labor guarantee',
      needsHumanReading: false,
    },
  },
  {
    text: 'We can be there today, 4 to 6 pm. $365 including a $95 call-out, diagnosis and a replacement inlet valve or pump sensor. 1-year parts warranty.',
    read: {
      priceCents: 36500,
      feeText: '$95 call-out included',
      earliestVisit: 'Today, 4 to 6 pm',
      partsIncluded: 'yes',
      terms: '1-year parts warranty',
      needsHumanReading: false,
    },
  },
  {
    text: `We can send someone ${weekday} morning. Estimate is $310 with a $75 visit fee. Parts are extra. 60-day labor guarantee.`,
    read: {
      priceCents: 31000,
      feeText: '$75 visit fee',
      earliestVisit: `${weekday} morning`,
      partsIncluded: 'no',
      terms: '60-day labor guarantee',
      needsHumanReading: false,
    },
  },
];

/** The reply for the nth company to answer. */
export function demoReply(n: number, weekday: string): DemoReply {
  const all = replies(weekday);
  return all[n % all.length]!;
}
