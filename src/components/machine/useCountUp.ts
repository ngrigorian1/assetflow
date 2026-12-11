import { useEffect, useState } from 'react';

const STEPS = 30;
const STEP_MS = 30;

/** Counts smoothly from `from` up to `value`. Without `from`, shows `value` at once. */
export function useCountUp(value: number, from: number | null): number {
  const [step, setStep] = useState(0);
  const counting = from !== null && from < value && step < STEPS;
  useEffect(() => {
    if (!counting) return;
    const timer = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [counting, step]);
  if (!counting) return value;
  return Math.round((from + ((value - from) * step) / STEPS) / 100) * 100;
}
