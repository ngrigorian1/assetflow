import { isCompleteAccessCode } from './auth';
import { codeFromBytes, codeLine } from './accessCode';

it('makes a code the Join screen accepts', () => {
  const code = codeFromBytes(new Uint8Array([0, 1, 2, 3, 4, 5]));
  expect(code).toBe('ABC-DEF');
  expect(isCompleteAccessCode(code!)).toBe(true);
});

it('never uses characters that look alike', () => {
  for (let byte = 0; byte < 248; byte += 6) {
    const code = codeFromBytes(new Uint8Array(Array.from({ length: 6 }, (_, i) => byte + i)));
    expect(code ?? '').not.toMatch(/[01OIL]/);
  }
});

it('skips bytes that would bias the result, and says when it runs out', () => {
  expect(codeFromBytes(new Uint8Array([255, 250, 0, 0, 0, 0, 0, 0]))).toBe('AAA-AAA');
  expect(codeFromBytes(new Uint8Array([1, 2, 3]))).toBeNull();
});

it('describes the code', () => {
  expect(codeLine('Burbank')).toBe('Logger at Burbank · works for 7 days · used once');
});
