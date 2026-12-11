/**
 * Calls our Supabase Edge Functions, which hold the keys. A task that is not built yet
 * fails, and the screen shows its manual fallback.
 */
import { File } from 'expo-file-system';
import type { z } from 'zod';

import { getSupabase } from '@/data/supabase';

import {
  briefSchema,
  coverageItemsSchema,
  emailResultSchema,
  equipmentReadsSchema,
  foundCompaniesSchema,
  invoiceReadSchema,
  quoteReadSchema,
  READ_STAGES,
  tryItemsSchema,
  upkeepJobsSchema,
  type FileRef,
  type Integrations,
} from './types';

export const TIMEOUT_MS = 30_000;
/** Jobs that search the web take longer. */
export const SEARCH_TIMEOUT_MS = 90_000;

export class IntegrationError extends Error {}

/** A photo or PDF on the phone, as the function takes it. */
const contents = async (file: FileRef) => ({
  data: await new File(file.path).base64(),
  mimeType: file.mimeType ?? 'image/jpeg',
});

async function call<T extends z.ZodType>(
  fn: 'read-photo' | 'send-email',
  body: Record<string, unknown>,
  schema: T,
  limit = TIMEOUT_MS,
): Promise<z.infer<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new IntegrationError(`${fn} timed out`)), limit);
  });
  try {
    const { data, error } = await Promise.race([
      getSupabase().functions.invoke(fn, { body }),
      timeout,
    ]);
    if (error) throw new IntegrationError(`${fn} failed`);
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new IntegrationError(`${fn} returned an unexpected shape`);
    return parsed.data;
  } finally {
    clearTimeout(timer);
  }
}

export const live: Integrations = {
  async readEquipmentPhotos(files, onProgress) {
    onProgress?.({ percent: 10, stage: READ_STAGES[0] });
    const result = await call(
      'read-photo',
      { task: 'equipment', files: await Promise.all(files.map(contents)) },
      equipmentReadsSchema,
      SEARCH_TIMEOUT_MS,
    );
    onProgress?.({ percent: 100, stage: READ_STAGES[2] });
    return result;
  },
  proposeUpkeep: (equipment) => call('read-photo', { task: 'upkeep', equipment }, upkeepJobsSchema),
  proposeThingsToTry: (machineKind, symptom, machineName, history, detail) =>
    call(
      'read-photo',
      { task: 'thingsToTry', machineKind, symptom, machineName, history, detail },
      tryItemsSchema,
    ),
  readInvoice: async (file) =>
    call('read-photo', { task: 'invoice', file: await contents(file) }, invoiceReadSchema),
  readEmailReply: (emailText, context) =>
    call('read-photo', { task: 'reply', emailText, context }, quoteReadSchema),
  generateServiceBrief: (request, history) =>
    call('read-photo', { task: 'brief', request, history }, briefSchema, SEARCH_TIMEOUT_MS),
  findNearbyCompanies: (address, machineKind, radiusMiles, excludeEmails, reportId) =>
    call(
      'read-photo',
      { task: 'nearby', address, machineKind, radiusMiles, excludeEmails, reportId },
      foundCompaniesSchema,
      SEARCH_TIMEOUT_MS,
    ),
  readCoverage: async (document, equipment) =>
    call(
      'read-photo',
      { task: 'coverage', document: await contents(document), equipment },
      coverageItemsSchema,
      SEARCH_TIMEOUT_MS,
    ),
  sendEmail: (email) => call('send-email', { ...email }, emailResultSchema),
};
