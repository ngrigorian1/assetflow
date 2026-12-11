// Demo only: the invoice email arriving. The notification watcher does the pop-up.
import type { QueryClient } from '@tanstack/react-query';

import { simulateInvoice, type Arrived } from '@/data/invoices';

export async function invoiceArrives(
  client: QueryClient,
  requestId?: string,
): Promise<Arrived | null> {
  const arrived = await simulateInvoice(requestId);
  if (arrived) void client.invalidateQueries();
  return arrived;
}
