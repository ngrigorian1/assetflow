// "Repair or replace?" (SPEC 5.5, 15.7).
import { formatMoney } from './money';

export type Verdict = 'replace' | 'close' | 'keep';

/** From $1,200 spent it is time to replace; from $1,000 it is close. */
export function verdict(spentCents: number): Verdict {
  if (spentCents >= 120_000) return 'replace';
  if (spentCents >= 100_000) return 'close';
  return 'keep';
}

export function verdictText(input: {
  spentCents: number;
  /** What the machine was bought for, if known. */
  priceCents: number | null;
  replacementCents: number;
  /** "freezer" */
  noun: string;
  /** The approved estimate of a repair that is booked but not yet invoiced. */
  bookedCents: number | null;
}): { kicker: string; title: string; line: string } {
  const { spentCents, priceCents, replacementCents, noun, bookedCents } = input;
  const spent = formatMoney(spentCents);
  const fresh = formatMoney(replacementCents);
  switch (verdict(spentCents)) {
    case 'replace':
      return {
        kicker: 'Repairs are past half the price of a new one',
        title: `Plan to replace this ${noun}`,
        line: `You have spent ${spent}${
          priceCents ? ` on a machine bought for ${formatMoney(priceCents)}` : ''
        }. A new one is about ${fresh}. Past half that price, replacing usually costs less over time.`,
      };
    case 'close':
      return {
        kicker: 'Getting close to half the price of a new one',
        title: 'One more big repair tips it',
        line: `You have spent ${spent}. A new one is about ${fresh}, so ${formatMoney(
          replacementCents / 2,
        )} is the line.${
          bookedCents
            ? ` If this repair lands near ${formatMoney(bookedCents)}, you will be at ${formatMoney(
                spentCents + bookedCents,
              )}.`
            : ''
        }`,
      };
    default:
      return {
        kicker: 'Still worth repairing',
        title: 'Keep repairing for now',
        line: 'Repairs are well under half the price of a new one.',
      };
  }
}

/** What the companies are asked: "... a new walk-in freezer, same size as the WF-2200". */
export function replacementQuestion(name: string, model: string | null): string {
  const what = name.charAt(0).toLowerCase() + name.slice(1);
  return `Price to supply and install a new ${what}${model ? `, same size as the ${model}` : ''}`;
}

export function replacementEmail(input: { question: string; business: string }) {
  return {
    subject: input.question,
    body: [
      'Hello,',
      `${input.question}. Could you send us a price?`,
      `Sent for ${input.business} through AssetFlow. Reply to this email.`,
    ].join('\n\n'),
  };
}

/** Each company that has worked on the machine, once. */
export function companiesToAsk<T extends { id: string }>(repairs: { company: T | null }[]): T[] {
  const found = new Map<string, T>();
  for (const { company } of repairs) if (company) found.set(company.id, company);
  return [...found.values()];
}
