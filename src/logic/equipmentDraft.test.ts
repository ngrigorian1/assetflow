import { MIXER } from '@/integrations/fixtures';

import {
  applyEdit,
  categoryFor,
  FIELDS,
  fieldText,
  kindFor,
  needsCheck,
  parseDateText,
  warrantyEnd,
  warrantyNote,
} from './equipmentDraft';

it('shows the seven rows from the spec with the demo values', () => {
  expect(FIELDS.map((f) => [f.label, fieldText(MIXER, f.key)])).toEqual([
    ['Name', 'KitchenAid 7-qt mixer'],
    ['Model', '7QT-4410'],
    ['Serial', 'W31822094'],
    ['Type', 'Food prep'],
    ['Purchased', 'Mar 14, 2025'],
    ['Store', 'Kitchen Supply Co.'],
    ['Price', '$529.00'],
  ]);
});

it('works out the warranty end', () => {
  expect(warrantyEnd(MIXER)).toBe('2028-03-14');
  expect(warrantyNote(3)).toBe('3 years from purchase, per the receipt');
  expect(warrantyEnd({ ...MIXER, purchasedOn: null })).toBeNull();
});

it('keeps edits, and keeps the old value when the new one is empty or unreadable', () => {
  expect(applyEdit(MIXER, 'serial', ' W99999999 ').serial).toBe('W99999999');
  expect(applyEdit(MIXER, 'serial', '  ').serial).toBe('W31822094');
  expect(applyEdit(MIXER, 'priceCents', '$1,200').priceCents).toBe(120000);
  expect(applyEdit(MIXER, 'priceCents', 'lots').priceCents).toBe(52900);
  expect(applyEdit(MIXER, 'purchasedOn', '4/2/2025').purchasedOn).toBe('2025-04-02');
  expect(applyEdit(MIXER, 'purchasedOn', 'last spring').purchasedOn).toBe('2025-03-14');
});

it('reads dates people type', () => {
  expect(parseDateText('March 14 2025')).toBe('2025-03-14');
  expect(parseDateText('2025-03-14')).toBe('2025-03-14');
  expect(parseDateText('Feb 30, 2025')).toBeNull();
});

it('flags unsure values', () => {
  expect(needsCheck(MIXER, 'serial')).toBe(false);
  const unsure = { ...MIXER, confidence: { serial: 0.4 } };
  expect(needsCheck(unsure, 'serial')).toBe(true);
  expect(needsCheck(applyEdit(unsure, 'serial', 'W1'), 'serial')).toBe(false);
});

it('files the machine under a category and kind', () => {
  expect(categoryFor('Food prep')).toBe('food_prep');
  expect(categoryFor('refrigeration and ice')).toBe('refrigeration_ice');
  expect(categoryFor('Blender')).toBe('other');
  expect(kindFor(MIXER)).toBe('mixer');
  expect(kindFor({ name: 'Ice machine', type: null })).toBe('ice');
  expect(kindFor({ name: 'Walk-in freezer', type: null })).toBe('cold');
});
