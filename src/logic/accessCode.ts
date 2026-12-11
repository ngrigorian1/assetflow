// New access codes. Letters and numbers that are hard to mix up when read aloud
// (no 0/O, 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Turns random bytes into a code like "KQ7-4F2". Needs at least 6 usable bytes. */
export function codeFromBytes(bytes: Uint8Array): string | null {
  // Skip bytes that would make some characters more likely than others.
  const limit = 256 - (256 % ALPHABET.length);
  const characters: string[] = [];
  for (const byte of bytes) {
    if (byte >= limit) continue;
    characters.push(ALPHABET[byte % ALPHABET.length]!);
    if (characters.length === 6) {
      return `${characters.slice(0, 3).join('')}-${characters.slice(3).join('')}`;
    }
  }
  return null;
}

/** The line under a new code. */
export function codeLine(locationName: string): string {
  return `Logger at ${locationName} · works for 7 days · used once`;
}
