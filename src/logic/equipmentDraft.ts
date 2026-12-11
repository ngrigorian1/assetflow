// What was read about a new machine, as the person checks and corrects it.
import type { EquipmentRead } from '@/integrations/types';

import { longDate } from './dates';
import { CATEGORIES, type Category } from './equipment';

export const FIELDS = [
  { key: 'name', label: 'Name' },
  { key: 'model', label: 'Model' },
  { key: 'serial', label: 'Serial' },
  { key: 'type', label: 'Type' },
  { key: 'purchasedOn', label: 'Purchased' },
  { key: 'store', label: 'Store' },
  { key: 'priceCents', label: 'Price' },
] as const;
export type FieldKey = (typeof FIELDS)[number]['key'];

export const EMPTY_READ: EquipmentRead = {
  name: null,
  model: null,
  serial: null,
  type: null,
  purchasedOn: null,
  store: null,
  priceCents: null,
  warrantyYears: null,
  confidence: {},
};

/** The value as shown in the table ("Mar 14, 2025", "$529.00"). */
export function fieldText(draft: EquipmentRead, key: FieldKey): string {
  if (key === 'purchasedOn') return draft.purchasedOn ? longDate(draft.purchasedOn) : '';
  if (key === 'priceCents') {
    if (draft.priceCents === null) return '';
    return `$${(draft.priceCents / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return draft[key] ?? '';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Accepts "Mar 14, 2025", "March 14 2025", "3/14/2025" and "2025-03-14". */
export function parseDateText(text: string): string | null {
  const value = text.trim().toLowerCase();
  let parts: [number, number, number] | null = null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (m) parts = [Number(m[1]), Number(m[2]), Number(m[3])];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (m) parts = [Number(m[3]), Number(m[1]), Number(m[2])];
  m = /^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/.exec(value);
  if (m) parts = [Number(m[3]), MONTHS.indexOf(m[1] ?? '') + 1, Number(m[2])];
  if (!parts) return null;
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? date.toISOString().slice(0, 10) : null;
}

export function parsePriceText(text: string): number | null {
  const value = text.replace(/[$,\s]/g, '');
  return /^\d{1,7}(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : null;
}

/** An empty value, or a date or price we cannot understand, keeps the old one. */
export function applyEdit(draft: EquipmentRead, key: FieldKey, text: string): EquipmentRead {
  const value = text.trim();
  if (!value) return draft;
  const confidence = { ...draft.confidence, [key]: 1 };
  if (key === 'purchasedOn') {
    const date = parseDateText(value);
    return date ? { ...draft, purchasedOn: date, confidence } : draft;
  }
  if (key === 'priceCents') {
    const cents = parsePriceText(value);
    return cents === null ? draft : { ...draft, priceCents: cents, confidence };
  }
  return { ...draft, [key]: value, confidence };
}

/** The reader was unsure, so the row asks the person to look. */
export const needsCheck = (draft: EquipmentRead, key: FieldKey) =>
  fieldText(draft, key) !== '' && (draft.confidence[key] ?? 1) < 0.6;

/** Purchase date plus the warranty term, or null if either is unknown. */
export function warrantyEnd(draft: EquipmentRead): string | null {
  if (!draft.purchasedOn || !draft.warrantyYears) return null;
  const date = new Date(`${draft.purchasedOn}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + Math.round(draft.warrantyYears * 12));
  return date.toISOString().slice(0, 10);
}

export const warrantyNote = (years: number) =>
  `${years} ${years === 1 ? 'year' : 'years'} from purchase, per the receipt`;

export function categoryFor(type: string | null): Category {
  const wanted = (type ?? '').trim().toLowerCase();
  return CATEGORIES.find((c) => c.label.toLowerCase() === wanted)?.key ?? 'other';
}

/** Picks which "things to try" a machine gets later. */
export function kindFor(draft: Pick<EquipmentRead, 'name' | 'type'>) {
  const text = `${draft.name ?? ''} ${draft.type ?? ''}`.toLowerCase();
  if (/mixer/.test(text)) return 'mixer';
  if (/\bice (machine|maker)/.test(text)) return 'ice';
  if (/fryer/.test(text)) return 'fryer';
  if (/freezer|fridge|refrigerator|cooler/.test(text)) return 'cold';
  return 'other';
}
