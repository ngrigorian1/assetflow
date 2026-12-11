// The amber alert on Repairs: invoices that came in over the quote (SPEC 6.9, 15.7).
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { Notice } from '@/components/Notice';
import { listOpenInvoices } from '@/data/invoices';
import { alertTitle } from '@/logic/invoice';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';

export function InvoiceAlerts() {
  const router = useRouter();
  const profile = useProfile();
  const { scope } = useLocationScope();
  const isAdmin = profile.role === 'admin';
  const invoices = useQuery({
    queryKey: ['openInvoices', profile.id, scope],
    enabled: isAdmin,
    queryFn: () => listOpenInvoices(scope),
  });
  if (!isAdmin) return null;

  return (
    <>
      {(invoices.data ?? [])
        .filter((invoice) => invoice.overByCents > 0)
        .map((invoice) => (
          <Notice
            key={invoice.id}
            amber
            title={alertTitle(invoice.machine.name, invoice.overByCents)}
            sub="Check it before you pay."
            onPress={() =>
              router.push(
                invoice.attached ? `/price-check/${invoice.id}` : `/invoice/${invoice.id}`,
              )
            }
          />
        ))}
    </>
  );
}
