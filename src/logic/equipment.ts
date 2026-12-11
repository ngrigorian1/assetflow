// Everything the equipment screens work out from the stored records.
import { daysUntil, longDate, monthYear, shortDate } from './dates';
import { formatMoney } from './money';
import { verdict } from './replace';

export const CATEGORIES = [
  { key: 'refrigeration_ice', label: 'Refrigeration and ice' },
  { key: 'cooking', label: 'Cooking' },
  { key: 'dishwashing', label: 'Dishwashing' },
  { key: 'food_prep', label: 'Food prep' },
  { key: 'other', label: 'Other' },
] as const;

export type Category = (typeof CATEGORIES)[number]['key'];

/** Machines under their category, in the fixed order. Empty categories are left out. */
export function groupByCategory<T extends { category: Category }>(machines: T[]) {
  return CATEGORIES.map(({ key, label }) => ({
    label,
    machines: machines.filter((m) => m.category === key),
  })).filter((group) => group.machines.length > 0);
}

export type StatusInput = {
  hasOpenRepair: boolean;
  /** Jobs the location manager does themselves, with their next date. */
  upkeep: { title: string; due: string }[];
  nextServiceOn: string | null;
  underContract: boolean;
  warrantyEndsOn: string | null;
};

const SOON_DAYS = 14;

/** The one line under a machine in the list. `urgent` is shown in amber. */
export function equipmentStatus(input: StatusInput, today: Date) {
  const plain = (text: string) => ({ text, urgent: false });
  if (input.hasOpenRepair) return { text: 'Repair open', urgent: true };

  const next = [...input.upkeep]
    .sort((a, b) => a.due.localeCompare(b.due))
    .find((job) => daysUntil(job.due, today) <= SOON_DAYS);
  if (next) {
    const what = /filter/i.test(next.title) ? 'Filter' : 'Service';
    return plain(`${what} due ${shortDate(next.due)}`);
  }
  if (input.nextServiceOn) return plain(`Service due ${shortDate(input.nextServiceOn)}`);
  if (input.underContract) return plain('Under contract');
  if (input.warrantyEndsOn) {
    return plain(
      daysUntil(input.warrantyEndsOn, today) >= 0
        ? `Warranty to ${monthYear(input.warrantyEndsOn)}`
        : 'Warranty ended',
    );
  }
  return plain('');
}

export function repairTotal(repairs: { totalCents: number }[]): number {
  return repairs.reduce((sum, repair) => sum + repair.totalCents, 0);
}

/** "88% of the purchase price", red once repairs reach what the machine cost. */
export function spendShare(spentCents: number, priceCents: number) {
  const percent = Math.round((spentCents / priceCents) * 100);
  return {
    percent,
    text: `${percent}% of the purchase price`,
    over: spentCents >= priceCents,
  };
}

/** The chip on the "Repair or replace?" row (SPEC 15.7). */
export function repairOrReplaceChip(spentCents: number): string {
  return { replace: 'Replace soon', close: 'Getting close', keep: 'Admin' }[verdict(spentCents)];
}

/** "10 days left", "1 day left", or "Ended Dec 20, 2026". */
export function warrantyStatus(item: { endsOn: string }, today: Date): string {
  const days = daysUntil(item.endsOn, today);
  if (days < 0) return `Ended ${longDate(item.endsOn)}`;
  if (days === 0) return 'Ends today';
  return `${days} ${days === 1 ? 'day' : 'days'} left`;
}

export type Coverage = {
  id: string;
  title: string;
  covered: boolean;
  endsOn: string | null;
  detail: string;
};

/** A check or a cross, and the line under it. Cover that has run out becomes a cross. */
export function coverageRow(item: Coverage, today: Date) {
  if (!item.covered || !item.endsOn) {
    return { covered: item.covered, sub: item.detail };
  }
  const status = warrantyStatus({ endsOn: item.endsOn }, today);
  if (daysUntil(item.endsOn, today) < 0) return { covered: false, sub: status };
  return { covered: true, sub: `${item.detail} · ${status}` };
}

export type Repair = {
  id: string;
  issue: string;
  repairedOn: string;
  totalCents: number;
  partsCents: number | null;
  laborCents: number | null;
  partsWarrantyUntil: string | null;
  companyName: string | null;
  /** The approved estimate, when this repair came from an invoice against one. */
  estimateCents?: number | null;
};

/** "Jun 12, 2026 · Arctic Service Co. · Parts $115, labor $300" */
export function repairLine(repair: Repair): string {
  const split =
    repair.partsCents !== null && repair.laborCents !== null
      ? `Parts ${formatMoney(repair.partsCents)}, labor ${formatMoney(repair.laborCents)}`
      : null;
  return [longDate(repair.repairedOn), repair.companyName, split].filter(Boolean).join(' · ');
}

/** "Estimate $180, invoice $215" */
export function estimateTag(repair: Repair): string | null {
  return repair.estimateCents
    ? `Estimate ${formatMoney(repair.estimateCents)}, invoice ${formatMoney(repair.totalCents)}`
    : null;
}

/** "Parts covered until Dec 20", while that is still true. */
export function partsTag(repair: Repair, today: Date): string | null {
  const until = repair.partsWarrantyUntil;
  if (!until || daysUntil(until, today) < 0) return null;
  return `Parts covered until ${shortDate(until)}`;
}

export type Doc = {
  id: string;
  kind: string;
  title: string;
  date: string | null;
  amountCents: number | null;
};

/** "Receipt, 3 invoices, manual" */
export function documentsSummary(docs: { kind: string }[]): string {
  const count = (...kinds: string[]) => docs.filter((d) => kinds.includes(d.kind)).length;
  const many = (n: number, one: string, more: string) =>
    n === 0 ? null : n === 1 ? one : `${n} ${more}`;
  const invoices = count('invoice');
  const text = [
    many(count('receipt'), 'receipt', 'receipts'),
    invoices ? `${invoices} ${invoices === 1 ? 'invoice' : 'invoices'}` : null,
    many(count('manual'), 'manual', 'manuals'),
    many(count('photo', 'serial', 'error', 'text'), '1 photo', 'photos'),
    many(count('pdf'), '1 file', 'files'),
  ]
    .filter(Boolean)
    .join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The line under a document's title. */
export function documentLine(doc: Doc): string {
  if (!doc.date) return '';
  if (doc.kind === 'manual') return `Added ${longDate(doc.date)}`;
  if (doc.kind === 'receipt') return `${longDate(doc.date)} · warranty details`;
  return longDate(doc.date);
}

/** "Model WF-2200 · Serial 40918-C · Burbank, back kitchen" */
export function machineLine(machine: {
  model: string | null;
  serial: string | null;
  locationName: string;
  area: string | null;
}): string {
  return [
    machine.model ? `Model ${machine.model}` : null,
    machine.serial ? `Serial ${machine.serial}` : null,
    [machine.locationName, machine.area].filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
}
