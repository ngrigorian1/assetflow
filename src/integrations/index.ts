/** Screens import reading, search and email from here and nowhere else. */
import { live } from './live';
import { stub } from './stub';
import type { Integrations } from './types';

/** The AI jobs that are built. Everything else, email included, is still pretend. */
export const aiOnly: Integrations = {
  ...stub,
  readEquipmentPhotos: live.readEquipmentPhotos,
  proposeUpkeep: live.proposeUpkeep,
  proposeThingsToTry: live.proposeThingsToTry,
  readInvoice: live.readInvoice,
  readEmailReply: live.readEmailReply,
  generateServiceBrief: live.generateServiceBrief,
  findNearbyCompanies: live.findNearbyCompanies,
  readCoverage: live.readCoverage,
};

export function pickIntegrations(mode: string | undefined): Integrations {
  if (mode === 'live') return live;
  return mode === 'ai' ? aiOnly : stub;
}

export const integrations = pickIntegrations(process.env.EXPO_PUBLIC_INTEGRATIONS);

export * from './types';
