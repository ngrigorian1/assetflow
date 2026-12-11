import { integrations } from '@/integrations';
import type { MachineKind, Symptom, TryItem } from '@/integrations/types';
import { thingsToTry } from '@/logic/report';

/** INTEGRATIONS 3.3: wait this long at most, then use the fixed list. */
export const THINGS_TIMEOUT_MS = 8_000;

export async function loadThingsToTry(
  kind: MachineKind,
  symptom: Symptom,
  machineName: string,
): Promise<TryItem[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = new Promise<TryItem[]>((resolve) => {
    timer = setTimeout(() => resolve(thingsToTry(kind, symptom)), THINGS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      integrations.proposeThingsToTry(kind, symptom, machineName),
      fallback,
    ]);
  } catch {
    return thingsToTry(kind, symptom);
  } finally {
    clearTimeout(timer);
  }
}
