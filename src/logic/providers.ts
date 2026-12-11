// Repair companies: how they are ranked and described (SPEC 15.5 and 15.9).

/** A review's face, 0 to 4. */
export const FACES = ['Awful', 'Not great', 'Okay', 'Good', 'Great'] as const;

export type Company = {
  id: string;
  name: string;
  email: string;
  source: 'saved' | 'nearby';
  isUsual: boolean;
  rating: number | null;
  distanceMiles: number | null;
  /** Past repairs this company did. */
  jobs: number;
  /** The latest review. */
  review: { face: number; note: string | null } | null;
};

const score = (c: Company) => (c.review ? c.review.face : -1) * 10 + (c.isUsual ? 5 : 0);

/** Best reviewed first, with a boost for the usual one. Ties keep the order they came in. */
export const rankSaved = (companies: Company[]) =>
  [...companies].sort((a, b) => score(b) - score(a));

export function savedLine(c: Company): string {
  if (c.isUsual) {
    return c.jobs ? `Your usual · ${c.jobs} past ${c.jobs === 1 ? 'job' : 'jobs'}` : 'Your usual';
  }
  return c.jobs || c.review ? 'Worked with you before' : 'Added by email';
}

const NOTE_LENGTH = 38;

/** "You rated: Good · Fast and honest…", or null for a company never reviewed. */
export function ratingLine(review: Company['review']): string | null {
  if (!review) return null;
  const rated = `You rated: ${FACES[review.face]}`;
  const note = review.note?.trim();
  if (!note) return rated;
  return `${rated} · ${note.length > NOTE_LENGTH ? `${note.slice(0, NOTE_LENGTH)}…` : note}`;
}

/** "4.7 rating · 3 mi away" */
export function nearbyLine(rating: number | null | undefined, miles: number | null | undefined) {
  return [
    rating != null ? `${rating.toFixed(1)} rating` : null,
    miles != null ? `${miles} mi away` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The line under a name on the Repair companies screen. */
export const providerLine = (c: Company) =>
  c.review ? `You rated: ${FACES[c.review.face]}` : c.email;

export const looksLikeEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

/** "service@metrorepair.com" becomes "Metrorepair Repair". */
export function companyNameFromEmail(email: string): string {
  const domain = email.trim().split('@')[1]?.split('.')[0] ?? '';
  return `${domain.charAt(0).toUpperCase()}${domain.slice(1)} Repair`;
}

/** "1 company", "3 companies" */
export const companyCount = (n: number) => `${n} ${n === 1 ? 'company' : 'companies'}`;

/** One or two names, or "A, B and 3 more". */
export function toLine(names: string[]): string {
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}
