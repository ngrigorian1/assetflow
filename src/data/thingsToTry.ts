import { integrations } from '@/integrations';
import type { MachineKind, Symptom, TryItem } from '@/integrations/types';
import { thingsToTry } from '@/logic/report';

/** INTEGRATIONS 3.3: wait this long at most, then use the fixed list. */
export const THINGS_TIMEOUT_MS = 8_000;

export async function loadThingsToTry(report: {
  symptom: Symptom;
  detail: string | null;
  machine: { name: string; kind: MachineKind; history: string[] };
}): Promise<TryItem[]> {
  const { symptom, detail, machine } = report;
  const { kind } = machine;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = new Promise<TryItem[]>((resolve) => {
    timer = setTimeout(() => resolve(thingsToTry(kind, symptom)), THINGS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      integrations.proposeThingsToTry(
        kind,
        symptom,
        machine.name,
        machine.history,
        detail ?? undefined,
      ),
      fallback,
    ]);
  } catch {
    return thingsToTry(kind, symptom);
  } finally {
    clearTimeout(timer);
  }
}
