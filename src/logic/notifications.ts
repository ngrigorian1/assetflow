// The notifications list, and which new ones pop up while the app is open (SPEC 9).
import { shortDate } from './dates';

export type Notification = {
  id: string;
  kind: 'reply' | 'invoice' | 'maintenance' | 'problem' | 'booking';
  title: string;
  body: string;
  refType: string | null;
  refId: string | null;
  locationId: string | null;
  read: boolean;
  createdAt: string;
  /** For a problem report: the request, once companies have been asked. */
  requestId: string | null;
};

/** "Just now", "5m ago", "2h ago", "Yesterday", then the date. */
export function timeAgo(createdAt: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - new Date(createdAt).getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 48 * 60) return 'Yesterday';
  return shortDate(createdAt.slice(0, 10));
}

/** Those about the locations being looked at. `scope` null means all of them. */
export function inScope(list: Notification[], scope: string[] | null): Notification[] {
  return scope ? list.filter((n) => !n.locationId || scope.includes(n.locationId)) : list;
}

export const unreadCount = (list: Notification[]) => list.filter((n) => !n.read).length;

/** Where tapping one goes. */
export function notificationRoute(n: Notification, role: 'admin' | 'logger'): string {
  const admin = role === 'admin';
  const id = n.refId;
  if (!id) return '/';
  switch (n.refType) {
    case 'problem_report':
      // An admin goes straight to asking for service (SPEC 6.3).
      if (n.requestId) return `/job/${n.requestId}`;
      return admin ? `/request-service/${id}` : `/job/${id}`;
    case 'upkeep_task':
      return '/schedule';
    case 'repair_request':
      return admin && n.kind === 'reply' ? `/offers/${id}` : `/job/${id}`;
    case 'service_brief':
      return admin ? `/brief/${id}` : `/job/${id}`;
    case 'invoice':
      return `/invoice/${id}`;
    case 'review':
      return `/review/${id}`;
    default:
      return '/';
  }
}

type Wanted = Record<'reply' | 'invoice' | 'maintenance' | 'problem', boolean>;

/** The newest unread event not seen before, of a kind that is switched on. */
export function toToast(
  list: Notification[],
  seen: ReadonlySet<string>,
  wanted: Wanted,
): Notification | null {
  return (
    list.find(
      (n) =>
        !n.read &&
        !seen.has(n.id) &&
        n.kind !== 'booking' &&
        // The "rate the visit" reminder follows your own tap, so it does not pop up.
        n.refType !== 'review' &&
        wanted[n.kind],
    ) ?? null
  );
}
