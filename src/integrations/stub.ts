/** Fake photo reading, company search and email, with realistic delays. */
import { addDays, today } from '@/logic/today';

import { thingsToTry } from '@/logic/report';

import * as demo from './fixtures';
import { READ_STAGES, type Integrations, type QuoteRead } from './types';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The three demo replies. Visit times are relative to the demo date (SPEC 16.1). */
function demoReplies(): { match: RegExp; quote: QuoteRead }[] {
  const inTwoDays = addDays(today(), 2).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
  return [
    {
      match: /\$230 flat/,
      quote: {
        priceCents: 23000,
        feeText: '$230 flat, parts up to $100 included',
        earliestVisit: `${inTwoDays}, afternoon`,
        partsIncluded: 'up_to_amount',
        terms: 'Parts up to $100 included. 30-day labor guarantee.',
        needsHumanReading: false,
      },
    },
    {
      match: /\$30 visit fee/,
      quote: {
        priceCents: 18000,
        feeText: '$30 visit fee + $150 first hour',
        earliestVisit: 'Tomorrow, morning',
        partsIncluded: 'no',
        terms: 'Parts extra. 90-day labor guarantee.',
        needsHumanReading: false,
      },
    },
    {
      match: /\$60 call-out/,
      quote: {
        priceCents: 21000,
        feeText: '$60 call-out + $150 first hour',
        earliestVisit: 'Today, 4 to 6 pm',
        partsIncluded: 'no',
        terms: 'Same-day service. Parts extra.',
        needsHumanReading: false,
      },
    },
  ];
}

const sent = new Map<string, string>();

export const stub: Integrations = {
  async readEquipmentPhotos(files, onProgress) {
    if (files.length === 0) throw new Error('Add at least one photo or file.');
    onProgress?.({ percent: 10, stage: READ_STAGES[0] });
    await wait(900);
    onProgress?.({ percent: 40, stage: READ_STAGES[1] });
    await wait(900);
    onProgress?.({ percent: 75, stage: READ_STAGES[2] });
    await wait(900);
    onProgress?.({ percent: 100, stage: READ_STAGES[2] });
    return [copy(demo.MIXER)];
  },

  async proposeUpkeep() {
    await wait(300);
    return copy(demo.MIXER_UPKEEP);
  },

  async proposeThingsToTry(machineKind, symptom) {
    await wait(1700);
    return copy(thingsToTry(machineKind, symptom));
  },

  /** A file path containing "ice" reads as the ice machine invoice; anything else as the gasket. */
  async readInvoice(file) {
    await wait(2000);
    return copy(/\bice\b/i.test(file.path) ? demo.ICE_MACHINE_INVOICE : demo.GASKET_INVOICE);
  },

  async readEmailReply(emailText) {
    await wait(300);
    const found = demoReplies().find((reply) => reply.match.test(emailText));
    return (
      found?.quote ?? {
        priceCents: null,
        feeText: null,
        earliestVisit: null,
        partsIncluded: 'unknown',
        terms: null,
        needsHumanReading: true,
      }
    );
  },

  /** The demo story is about the freezer's fan motor. Other machines get general advice. */
  async generateServiceBrief(request, history) {
    await wait(500);
    const price = `$${(request.priceCents / 100).toLocaleString('en-US')}`;
    const agreed = {
      visit: request.feeText,
      estimate: `${price} to start`,
      parts: 'Extra, quoted before they order',
      guarantee: request.terms,
    };
    if (!history.some((line) => /fan motor/i.test(line))) {
      return { agreed, ...copy(demo.GENERAL_BRIEF) };
    }
    return {
      agreed,
      typical: {
        lowCents: 20000,
        highCents: 50000,
        area: 'Burbank',
        note: 'Walk-in freezers that run warm are usually a fan, a door seal or a heater strip. Parts and extra time are what move the total. This is an estimate from similar repairs, not a quote.',
      },
      history: [
        {
          title: 'Arctic replaced the evaporator fan motor on Jun 12',
          detail: `Their parts warranty runs until Dec 20. If ${request.companyShortName} points to the fan again, ask them to check that coverage first.`,
        },
      ],
      watchFor: [
        {
          title: 'The same part again',
          detail:
            "If they suggest a new evaporator fan motor, Arctic's parts warranty is active until Dec 20.",
        },
        {
          title: 'Refrigerant top-ups',
          detail:
            'If it is low, ask whether they found a leak and whether fixing the leak is in the quote.',
        },
        {
          title: 'The visit fee',
          detail: 'Ask whether the visit fee is credited toward the repair if you approve it.',
        },
      ],
      questions: [
        'What specifically caused it to run warm?',
        'Is this related to the fan motor Arctic replaced in June?',
        'Does the estimate include all parts, labor and any return visit?',
        'What guarantee comes with the finished repair?',
      ],
    };
  },

  async findNearbyCompanies(_address, _machineKind, radiusMiles, excludeEmails) {
    await wait(3000);
    const exclude = new Set(excludeEmails.map((email) => email.toLowerCase()));
    return copy(
      demo.NEARBY_COMPANIES.filter(
        (company) => company.distanceMiles <= radiusMiles && !exclude.has(company.email),
      ),
    );
  },

  async readCoverage() {
    await wait(500);
    return copy(demo.FREEZER_COVERAGE);
  },

  /** Sends nothing. The same request, company and kind returns the same id, so no double sends. */
  async sendEmail(email) {
    await wait(300);
    const key = email.requestId ? `${email.requestId}|${email.to}|${email.kind}` : null;
    const existing = key ? sent.get(key) : undefined;
    if (existing) return { messageId: existing };
    const messageId = `stub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    if (key) sent.set(key, messageId);
    // Ids only: email bodies are never logged.
    console.log(`[stub email] ${email.kind} ${messageId}`);
    return { messageId };
  },
};
