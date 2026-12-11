/** How long each step of finding, writing, sending and booking shows, in ms (SPEC 15.5 to 15.7). */
export const PACE = {
  find: 1000,
  draft: 1100,
  send: 650,
  book: 900,
  /** One line of "reading the invoice". */
  read: 650,
  /** From "skip to repair day" until the invoice email arrives. */
  visit: 2000,
  /** From attaching an invoice until the toast. */
  attached: 1900,
};
