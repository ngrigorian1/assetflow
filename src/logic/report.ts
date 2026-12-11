// Reporting a problem: symptoms, the things to try, and the wording around them.
import { FIRST_TRY, ICE_TRIES, SYMPTOM_TRIES } from '@/integrations/fixtures';
import type { MachineKind, Symptom, TryItem } from '@/integrations/types';

/** In order: a chip's position is the number saved with the report. */
export const SYMPTOM_CHIPS = [
  'Running warm',
  "Won't turn on",
  'Leaking',
  'Odd noise',
  'Error on display',
  'Other',
] as const;

const OTHER: Symptom = 5;
const SHORT = 26;

/** The symptom everywhere except on its chip. "Something else" shows what was typed. */
export function symptomText(symptom: Symptom, detail: string | null): string {
  if (symptom !== OTHER) return SYMPTOM_CHIPS[symptom];
  const typed = detail?.trim();
  if (!typed) return 'Something else';
  return typed.length > SHORT ? `${typed.slice(0, SHORT)}…` : typed;
}

/** The fixed lists: the first fix by kind of machine, three more by symptom. */
export function thingsToTry(kind: MachineKind, symptom: Symptom): TryItem[] {
  if (kind === 'ice' && symptom === OTHER) return ICE_TRIES;
  return [FIRST_TRY[kind], ...SYMPTOM_TRIES[symptom]];
}

export const needsDescription = (symptom: Symptom) => symptom === OTHER;

export const canSendReport = (symptom: Symptom, detail: string) =>
  !needsDescription(symptom) || detail.trim().length > 0;

export type Step = { title: string; done: boolean; tried?: string };

export const doneCount = (steps: Step[]) => steps.filter((s) => s.done).length;

/** "1 step", "2 steps" or "None". */
export function stepsCount(count: number): string {
  if (count === 0) return 'None';
  return `${count} ${count === 1 ? 'step' : 'steps'}`;
}

/** "Completed by Maria S.", or "Completed by you" when there is no one else to name. */
export const completedBy = (name: string | null) => `Completed by ${name ?? 'you'}`;

/** `names` holds the other person who did the steps; empty means the reader did. */
export function stepsLabel(names: string[], count: number) {
  return { label: completedBy(names[0] ?? null), value: stepsCount(count) };
}

/** "WF-2200 · Serial 40918-C" */
export function machineSpec(model: string | null, serial: string | null): string {
  return [model, serial ? `Serial ${serial}` : null].filter(Boolean).join(' · ') || 'On file';
}

export const pastRepairs = (count: number) =>
  count === 0 ? 'None yet' : `${count}, with parts and invoices`;
