import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';

import { integrations } from '@/integrations';
import type { EquipmentRead, UpkeepJob } from '@/integrations/types';
import type { Context } from '@/logic/capture';
import { categoryFor, kindFor, warrantyEnd } from '@/logic/equipmentDraft';
import { nextDue } from '@/logic/upkeep';

import { getSupabase } from './supabase';

export type Manager = { id: string; name: string };

/** Who looks after a location's upkeep, or null if nobody has joined it yet. */
export async function getLocationManager(locationId: string): Promise<Manager | null> {
  const { data, error } = await getSupabase().rpc('location_manager', { p_location: locationId });
  if (error) throw error;
  const row = (data as { id: string; display_name: string }[])[0];
  return row ? { id: row.id, name: row.display_name } : null;
}

export type NewEquipment = {
  orgId: string;
  locationId: string;
  draft: EquipmentRead;
  items: Context[];
  /** Empty when upkeep is switched off. */
  jobs: UpkeepJob[];
  /** Today as "2026-12-10". */
  today: string;
};

const extension = (name: string) => /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase() ?? 'bin';

/** Uploads the photos and files, then saves the machine, files and jobs in one go. */
export async function saveEquipment(input: NewEquipment): Promise<string> {
  const { orgId, locationId, draft, items, jobs, today } = input;
  const id = Crypto.randomUUID();
  const files = [];
  for (const [index, item] of items.entries()) {
    // The folder decides who may read the file: {organization}/{location}/{name}.
    const path = `${orgId}/${locationId}/${id}-${index + 1}.${extension(item.name)}`;
    const bytes = await new File(item.uri).bytes();
    const { error } = await getSupabase()
      .storage.from('equipment-files')
      .upload(path, bytes.buffer as ArrayBuffer, { contentType: item.mimeType });
    if (error) throw error;
    const isImage = item.mimeType.startsWith('image/');
    files.push({
      kind: isImage ? 'photo' : 'pdf',
      storage_path: path,
      title: item.kind === 'photo' ? `Photo ${index + 1}` : item.name,
      document_date: today,
    });
  }
  const { error } = await getSupabase().rpc('add_equipment', {
    p_id: id,
    p_location: locationId,
    p_details: {
      name: draft.name,
      model: draft.model,
      serial: draft.serial,
      type: draft.type,
      category: categoryFor(draft.type),
      kind: kindFor(draft),
      purchased_on: draft.purchasedOn,
      store: draft.store,
      price_cents: draft.priceCents,
      warranty_ends_on: warrantyEnd(draft),
    },
    p_files: files,
    p_jobs: jobs.map((job) => ({
      title: job.title,
      frequency: job.frequency,
      needs_technician: job.needsTechnician,
      first_due: nextDue(today, job.frequency),
    })),
  });
  if (error) throw error;
  // Not awaited: it searches the web, and the machine is already saved.
  void addCoverage(orgId, id, draft, items).catch(() => {});
  return id;
}

/** Works out the warranty from the first photo or PDF. Only with the real AI. */
async function addCoverage(orgId: string, id: string, draft: EquipmentRead, items: Context[]) {
  const mode = process.env.EXPO_PUBLIC_INTEGRATIONS;
  const document = items.find((i) => /^(image\/|application\/pdf)/.test(i.mimeType));
  if ((mode !== 'live' && mode !== 'ai') || !document) return;
  const found = await integrations.readCoverage(
    { path: document.uri, mimeType: document.mimeType },
    {
      name: draft.name ?? '',
      serial: draft.serial,
      model: draft.model,
      purchasedOn: draft.purchasedOn,
      store: draft.store,
      priceCents: draft.priceCents,
    },
  );
  if (!found.length) return;
  const { error } = await getSupabase()
    .from('coverage_items')
    .insert(
      found.map((item, position) => ({
        org_id: orgId,
        equipment_id: id,
        title: item.title,
        covered: item.covered,
        ends_on: item.endsOn ?? null,
        detail: item.detail,
        position,
      })),
    );
  if (error) throw error;
}
