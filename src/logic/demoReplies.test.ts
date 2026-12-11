import { quoteReadSchema } from '@/integrations/types';

import { demoReply } from './demoReplies';
import { visitDate } from './offers';

test('every demo reply is a sensible ice machine quote', () => {
  for (let n = 0; n < 5; n++) {
    const { read, text } = demoReply(n, 'Saturday');
    expect(quoteReadSchema.parse(read)).toEqual(read);
    expect(read.priceCents).toBeGreaterThanOrEqual(15000);
    expect(read.priceCents).toBeLessThanOrEqual(45000);
    expect(text).toContain(`$${read.priceCents! / 100}`);
    expect(visitDate(read.earliestVisit, new Date('2026-12-10T00:00:00Z'))).not.toBeNull();
  }
});

test('gives five companies five different prices', () => {
  const prices = [0, 1, 2, 3, 4].map((n) => demoReply(n, 'Saturday').read.priceCents);
  expect(new Set(prices).size).toBe(5);
});
