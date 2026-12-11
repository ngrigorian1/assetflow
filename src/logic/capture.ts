// The four boxes on the capture screen. Box 1 is the first photo or file.

export const SLOT_COUNT = 4;

export type Context = { uri: string; kind: 'photo' | 'file'; name: string; mimeType: string };
export type Slots = (Context | null)[];

export const emptySlots = (): Slots => Array.from({ length: SLOT_COUNT }, () => null);

export const filled = (slots: Slots) => slots.filter((s): s is Context => s !== null);

/** At least one photo or file is needed before reading. */
export const canRead = (slots: Slots) => filled(slots).length > 0;

export const firstEmpty = (slots: Slots) => slots.findIndex((s) => s === null);

/** Puts items in the chosen box, then in the next empty ones. Extras are dropped. */
export function addToSlots(slots: Slots, index: number, items: Context[]): Slots {
  const next = [...slots];
  const order = [index, ...next.keys()].filter((i) => i >= 0 && i < SLOT_COUNT);
  for (const item of items) {
    const free = order.find((i) => next[i] === null);
    if (free === undefined) break;
    next[free] = item;
  }
  return next;
}

/** Box 1 stays; the optional boxes can be emptied. */
export const removeFromSlots = (slots: Slots, index: number): Slots =>
  slots.map((s, i) => (i === index && index > 0 ? null : s));

export function slotCaption(index: number, item: Context | null): string {
  if (!item) return `Photo ${index + 1}`;
  return item.kind === 'file' ? 'File · added' : `Photo ${index + 1} · added`;
}

export function addAnotherLabel(slots: Slots): string {
  const left = SLOT_COUNT - filled(slots).length;
  return left === 0 ? '4 of 4 photos added' : `Add another photo (${left} left)`;
}

/** Shown on the confirm screen when the read found no model or serial number. */
export function nameplateHint(draft: {
  model: string | null;
  serial: string | null;
}): string | null {
  const exactModel = draft.model !== null && draft.model !== '' && !/^likely\b/i.test(draft.model);
  if (exactModel && draft.serial) return null;
  return 'We could not read the exact model or serial number. For those, retake with a close-up of the nameplate sticker, or type them in below.';
}

export const readingTitle = (count: number) =>
  count > 1 ? 'Reading your photos' : 'Reading your photo';

/** The bar creeps towards this and waits there, however long the read takes. */
export const BAR_WAIT_AT = 92;
const BAR_SPEED_MS = 7000;

/**
 * How full the loading bar is after this long. It rises smoothly, quickly at first and ever more
 * slowly, so it never jumps and never reaches the end until the read is done.
 */
export function barPercent(elapsedMs: number): number {
  return BAR_WAIT_AT * (1 - Math.exp(-Math.max(0, elapsedMs) / BAR_SPEED_MS));
}

/** Which of the three staged texts to highlight for a bar this full. */
export function barStage(percent: number): number {
  return percent < 30 ? 0 : percent < 65 ? 1 : 2;
}
