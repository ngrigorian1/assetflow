import {
  addAnotherLabel,
  addToSlots,
  BAR_WAIT_AT,
  barPercent,
  barStage,
  canRead,
  emptySlots,
  nameplateHint,
  removeFromSlots,
  slotCaption,
  type Context,
} from './capture';

const photo = (uri: string): Context => ({
  uri,
  kind: 'photo',
  name: `${uri}.jpg`,
  mimeType: 'image/jpeg',
});
const pdf: Context = { uri: 'p', kind: 'file', name: 'sheet.pdf', mimeType: 'application/pdf' };

it('cannot continue with nothing, can with one photo or one PDF', () => {
  expect(canRead(emptySlots())).toBe(false);
  expect(canRead(addToSlots(emptySlots(), 0, [photo('a')]))).toBe(true);
  expect(canRead(addToSlots(emptySlots(), 0, [pdf]))).toBe(true);
});

it('fills the chosen box first and never more than four', () => {
  const some = addToSlots(addToSlots(emptySlots(), 0, [photo('a')]), 2, [photo('c')]);
  expect(some.map((s) => s?.uri ?? null)).toEqual(['a', null, 'c', null]);
  const full = addToSlots(some, 1, [photo('b'), photo('d'), photo('e')]);
  expect(full.map((s) => s?.uri)).toEqual(['a', 'b', 'c', 'd']);
});

it('removes optional boxes but not the first', () => {
  const slots = addToSlots(emptySlots(), 0, [photo('a'), photo('b')]);
  expect(removeFromSlots(slots, 1)[1]).toBeNull();
  expect(removeFromSlots(slots, 0)[0]?.uri).toBe('a');
});

it('labels the boxes and the button', () => {
  const slots = addToSlots(emptySlots(), 0, [photo('a')]);
  expect(slotCaption(0, slots[0] ?? null)).toBe('Photo 1 · added');
  expect(slotCaption(1, null)).toBe('Photo 2');
  expect(slotCaption(1, pdf)).toBe('File · added');
  expect(addAnotherLabel(slots)).toBe('Add another photo (3 left)');
  expect(addAnotherLabel(addToSlots(slots, 1, [pdf, pdf, pdf]))).toBe('4 of 4 photos added');
});

it('fills the loading bar smoothly, slowing down and waiting near the end', () => {
  const at = (s: number) => barPercent(s * 1000);
  expect(at(0)).toBe(0);
  // Always rising, never choppy: each second adds a little less than the one before.
  let step = Infinity;
  for (let s = 1; s < 60; s++) {
    const gain = at(s) - at(s - 1);
    expect(gain).toBeGreaterThan(0);
    expect(gain).toBeLessThan(step);
    step = gain;
  }
  expect(at(5)).toBeGreaterThan(40);
  expect(at(5)).toBeLessThan(60);
  // Even after a minute it waits just short of the end.
  expect(at(60)).toBeLessThan(BAR_WAIT_AT);
  expect(at(60)).toBeGreaterThan(90);
});

it('highlights the staged texts as the bar fills', () => {
  expect([0, 29, 30, 64, 65, 92].map(barStage)).toEqual([0, 0, 1, 1, 2, 2]);
});

describe('nameplateHint', () => {
  it('asks for a close-up of the nameplate when nothing exact was read', () => {
    expect(nameplateHint({ model: null, serial: null })).toMatch(/close-up of the nameplate/);
    expect(nameplateHint({ model: 'Likely Indigo NXT series', serial: null })).toMatch(/nameplate/);
    expect(nameplateHint({ model: 'KM-515MAJ', serial: null })).toMatch(/nameplate/);
  });
  it('says nothing when an exact model and a serial were read', () => {
    expect(nameplateHint({ model: 'KM-515MAJ', serial: 'M21984-07K' })).toBeNull();
  });
});
