// What the admin should look at about money: invoices that came in over the quote, ones
// that arrived by email, and (on Home) visits waiting to be rated (SPEC 6.9, 15.7).
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { Notice } from '@/components/Notice';
import { listOpenInvoices } from '@/data/invoices';
import { listReviewsDue } from '@/data/repairs';
import { machineNoun } from '@/logic/coverageQuestion';
import { alertTitle } from '@/logic/invoice';
import { shortName } from '@/logic/offers';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';

export function InvoiceAlerts({ place }: { place: 'home' | 'repairs' }) {
  const router = useRouter();
  const profile = useProfile();
  const { scope } = useLocationScope();
  const isAdmin = profile.role === 'admin';
  const invoices = useQuery({
    queryKey: ['openInvoices', profile.id, scope],
    enabled: isAdmin,
    queryFn: () => listOpenInvoices(scope),
  });
  const reviews = useQuery({
    queryKey: ['reviewsDue', profile.id, scope],
    enabled: isAdmin && place === 'home',
    queryFn: () => listReviewsDue(scope),
  });
  if (!isAdmin) return null;

  return (
    <>
      {(invoices.data ?? []).map((invoice) => {
        const open = () =>
          router.push(invoice.attached ? `/price-check/${invoice.id}` : `/invoice/${invoice.id}`);
        return [
          invoice.overByCents > 0 ? (
            <Notice
              key={`over-${invoice.id}`}
              amber
              title={alertTitle(invoice.machine.name, invoice.overByCents)}
              sub="Check it before you pay."
              onPress={open}
            />
          ) : null,
          place === 'home' && !invoice.attached ? (
            <Notice
              key={`arrived-${invoice.id}`}
              title="An invoice arrived by email"
              sub={`Review it and attach it to the ${machineNoun(invoice.machine.name)}.`}
              onPress={() => router.push(`/invoice/${invoice.id}`)}
            />
          ) : null,
        ];
      })}
      {/* A turned-off query still hands over what Home cached, so ask where we are. */}
      {(place === 'home' ? (reviews.data ?? []) : []).map((review) => (
        <Notice
          key={review.requestId}
          title={`How was ${shortName(review.company)}?`}
          sub="Rate the visit. It takes five seconds."
          onPress={() => router.push(`/review/${review.requestId}`)}
        />
      ))}
    </>
  );
}
