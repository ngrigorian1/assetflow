// The email a repair company gets (SPEC 6.5 and 15.5). Each company gets its own copy.
import type { Symptom } from '@/integrations/types';

import { parseDay, shortDate } from './dates';
import { SYMPTOM_CHIPS } from './report';

type Common = {
  machineName: string;
  locationName: string;
  model: string | null;
  serial: string | null;
  /** "2026-12-12", or null for as soon as possible. */
  neededBy: string | null;
  /** The admin who is asking. */
  senderName: string;
};

export type RepairEmail = Common & {
  kind: 'repair';
  symptom: Symptom;
  detail: string | null;
  /** The titles of the steps that were completed. */
  completedSteps: string[];
  /** Who did them, when it was not the sender. */
  stepsBy: string | null;
  repairCount: number;
  /** The date of the latest repair, "2026-10-03". */
  lastRepairOn: string | null;
};

export type UpkeepEmail = Common & { kind: 'upkeep'; job: string };

export type RequestEmail = { subject: string; body: string };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Thu, Dec 10" */
export const dayLabel = (iso: string) =>
  `${WEEKDAYS[parseDay(iso).getUTCDay()]}, ${shortDate(iso)}`;

export const dueLine = (neededBy: string | null) =>
  neededBy ? `We need someone on ${dayLabel(neededBy)}.` : 'We need someone as soon as possible.';

/** For the middle of a sentence. Brand names such as "KitchenAid" keep their capitals. */
function lowerFirst(text: string): string {
  const firstWord = text.split(' ')[0] ?? '';
  if (/[A-Z]/.test(firstWord.slice(1))) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** " (Model WF-2200, serial 40918-C)" */
function identity(model: string | null, serial: string | null): string {
  const parts = [model ? `Model ${model}` : null, serial ? `serial ${serial}` : null];
  const known = parts.filter(Boolean).join(', ');
  return known ? ` (${known.charAt(0).toUpperCase()}${known.slice(1)})` : '';
}

function problem(symptom: Symptom, detail: string | null): string {
  const typed = detail?.trim().replace(/\.+$/, '');
  if (symptom === 5) return typed || 'something else';
  return SYMPTOM_CHIPS[symptom].toLowerCase();
}

function stepsParagraph(steps: string[], by: string | null): string {
  if (!steps.length) return 'No troubleshooting steps have been completed yet.';
  const opening = by
    ? `${by}, our location manager, already tried these, and it is still not fixed:`
    : 'We already tried these, and it is still not fixed:';
  return [opening, ...steps.map((step) => `• ${step}`)].join('\n');
}

function historyLine(count: number, lastOn: string | null): string | null {
  if (!count || !lastOn) return null;
  const repairs = `${count} ${count === 1 ? 'repair' : 'repairs'}`;
  return `Repair history is attached (${repairs}, last on ${shortDate(lastOn)}).`;
}

export function buildRequestEmail(input: RepairEmail | UpkeepEmail): RequestEmail {
  const machine = lowerFirst(input.machineName);
  const signOff = `Thank you,\n${input.senderName}`;

  if (input.kind === 'upkeep') {
    const job = lowerFirst(input.job);
    return {
      subject: `${input.machineName} ${job}, ${input.locationName}: quote request`,
      body: [
        'Hello,',
        `We would like a quote for scheduled upkeep on our ${machine} in ${input.locationName}: ${job}. The manufacturer recommends a technician for it. ${dueLine(input.neededBy)}`,
        'Please reply with your price, your earliest visit, and what the visit includes.',
        signOff,
      ].join('\n\n'),
    };
  }

  return {
    subject: `${input.machineName} repair, ${input.locationName}: quote request`,
    body: [
      'Hello,',
      `Our ${machine} in ${input.locationName}${identity(input.model, input.serial)} has a problem: ${problem(input.symptom, input.detail)}. ${dueLine(input.neededBy)}`,
      'Please send your best price.',
      stepsParagraph(input.completedSteps, input.stepsBy),
      historyLine(input.repairCount, input.lastRepairOn),
      'Please reply with your price, your earliest visit, and whether parts are included.',
      signOff,
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}
