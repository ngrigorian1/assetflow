/** Screens import reading, search and email from here and nowhere else. */
import { live } from './live';
import { stub } from './stub';
import type { Integrations } from './types';

export function pickIntegrations(mode: string | undefined): Integrations {
  return mode === 'live' ? live : stub;
}

export const integrations = pickIntegrations(process.env.EXPO_PUBLIC_INTEGRATIONS);

export * from './types';
