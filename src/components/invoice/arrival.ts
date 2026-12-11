// Demo only: the invoice email arriving, with a toast if the admin asked to be told.
import type { QueryClient } from '@tanstack/react-query';

import { simulateInvoice, type Arrived } from '@/data/invoices';
import { loadPrefs } from '@/data/preferences';
import type { ToastMessage } from '@/state/ToastProvider';

export async function invoiceArrives(
  options: {
    userId: string;
    client: QueryClient;
    toast: (message: ToastMessage) => void;
    open: (invoiceId: string) => void;
  },
  requestId?: string,
): Promise<Arrived | null> {
  const arrived = await simulateInvoice(requestId);
  if (!arrived) return null;
  void options.client.invalidateQueries();
  if ((await loadPrefs(options.userId)).invoice) {
    options.toast({
      title: arrived.title,
      sub: arrived.sub,
      onPress: () => options.open(arrived.invoiceId),
    });
  }
  return arrived;
}
