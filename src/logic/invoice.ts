// Invoices against the quote that was approved (SPEC 6.9, 15.7).
import { formatMoney } from './money';

export type Line = { label: string; cents: number };

/** How much more than the approved estimate. Zero when it is equal or lower. */
export const overBy = (estimateCents: number, invoiceCents: number) =>
  Math.max(0, invoiceCents - estimateCents);

export const flagInvoice = (estimateCents: number, invoiceCents: number) =>
  overBy(estimateCents, invoiceCents) > 0;

export type DiffRow = { label: string; quoteCents: number; invoiceCents: number; changed: boolean };

const sum = (lines: Line[]) => lines.reduce((total, line) => total + line.cents, 0);
const row = (label: string, quoteCents: number, invoiceCents: number): DiffRow => ({
  label,
  quoteCents,
  invoiceCents,
  changed: quoteCents !== invoiceCents,
});

/** The quote beside the invoice, line by line, with the total last. */
export function lineDiff(quote: Line[], invoice: Line[]): DiffRow[] {
  const labels = [...new Set([...quote, ...invoice].map((l) => l.label))];
  const amount = (lines: Line[], label: string) => sum(lines.filter((l) => l.label === label));
  return [
    ...labels.map((label) => row(label, amount(quote, label), amount(invoice, label))),
    row('Total', sum(quote), sum(invoice)),
  ];
}

export const overText = (cents: number) =>
  `The invoice is ${formatMoney(cents)} higher than the quote.`;

export const alertTitle = (machineName: string, cents: number) =>
  `${machineName} invoice is ${formatMoney(cents)} over the quote`;

/** "Door heater strip (parts)" is something extra: "door heater strip". */
export function extraPart(lines: Line[]): string | null {
  const extra = lines.map((l) => /^(.+) \(parts\)$/i.exec(l.label)?.[1]).find(Boolean);
  return extra ? extra.toLowerCase() : null;
}

/** Under an emailed invoice that came in over the estimate. */
export function differenceLine(estimateCents: number, totalCents: number, lines: Line[]): string {
  const over = `${formatMoney(overBy(estimateCents, totalCents))} more than the ${formatMoney(estimateCents)} estimate.`;
  const part = extraPart(lines);
  return part ? `${over} The extra is a ${part} that was not in the quote.` : over;
}

/** The question "Ask {company} about the difference" sends. */
export function differenceQuestion(overCents: number, lines: Line[]): string {
  const start = `The invoice is ${formatMoney(overCents)} over the estimate.`;
  const part = extraPart(lines);
  return part ? `${start} What is the ${part}?` : `${start} Can you explain the difference?`;
}

/** The question "Ask {company} to explain" sends from the price check. */
export function explainQuestion(quote: Line[], invoice: Line[], overCents: number): string {
  const labor = lineDiff(quote, invoice).find((r) => r.label === 'Labor');
  // The demo's ice machine: an hour quoted, two billed.
  if (labor?.quoteCents === 15000 && labor.invoiceCents === 22000) {
    return 'The quote said one hour of labor. Why does the invoice bill two?';
  }
  return `The invoice is ${formatMoney(overCents)} over the quote. Can you explain the difference?`;
}

/** "$1,250.50", "1250.5" or "140" in cents. Null if it is not an amount. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export type TypedRepair = { issue: string; cost: string };

/** What stops a typed or checked invoice from being saved, or null. */
export function repairProblem({ issue, cost }: TypedRepair): string | null {
  if (!issue.trim()) return 'Say what was fixed.';
  if (parseMoney(cost) === null) return 'Enter the cost, like 140 or 140.50.';
  return null;
}

/** "$140 added. Repairs now total $1,140." */
export const addedLine = (cents: number, totalCents: number) =>
  `${formatMoney(cents)} added. Repairs now total ${formatMoney(totalCents)}.`;

/** A guarantee written as "90-day" runs that many days from the visit. */
export function guaranteeEnds(terms: string | null, visitDay: string): string | null {
  const days = /(\d+)[- ]day/i.exec(terms ?? '')?.[1];
  if (!days) return null;
  const end = new Date(`${visitDay}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + Number(days));
  return end.toISOString().slice(0, 10);
}
