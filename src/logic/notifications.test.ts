import { inScope, notificationRoute, timeAgo, toToast, type Notification } from './notifications';

const note = (more: Partial<Notification> = {}): Notification => ({
  id: 'n1',
  kind: 'problem',
  title: 'Maria S. reported a problem',
  body: 'Walk-in freezer is running warm',
  refType: 'problem_report',
  refId: 'r1',
  locationId: 'burbank',
  read: false,
  createdAt: '2026-12-10T10:00:00Z',
  requestId: null,
  ...more,
});

const all = { reply: true, invoice: true, maintenance: true, problem: true };

test('relative times', () => {
  const at = (time: string) => timeAgo('2026-12-10T10:00:00Z', new Date(time));
  expect(at('2026-12-10T10:00:20Z')).toBe('Just now');
  expect(at('2026-12-10T10:05:00Z')).toBe('5m ago');
  expect(at('2026-12-10T12:00:00Z')).toBe('2h ago');
  expect(at('2026-12-11T11:00:00Z')).toBe('Yesterday');
  expect(at('2026-12-14T10:00:00Z')).toBe('Dec 10');
});

test('a picked location hides the others', () => {
  const list = [note(), note({ id: 'n2', locationId: 'glendale' })];
  expect(inScope(list, ['glendale']).map((n) => n.id)).toEqual(['n2']);
  expect(inScope(list, null)).toHaveLength(2);
});

test('an admin opening a new report goes straight to asking for service', () => {
  expect(notificationRoute(note(), 'admin')).toBe('/request-service/r1');
  expect(notificationRoute(note({ requestId: 'q1' }), 'admin')).toBe('/job/q1');
  expect(
    notificationRoute(note({ kind: 'reply', refType: 'repair_request', refId: 'q1' }), 'admin'),
  ).toBe('/offers/q1');
  expect(notificationRoute(note({ refType: 'service_brief', refId: 'q1' }), 'logger')).toBe(
    '/job/q1',
  );
});

test('only new, unread, switched-on events pop up', () => {
  expect(toToast([note()], new Set(), all)?.id).toBe('n1');
  expect(toToast([note()], new Set(['n1']), all)).toBeNull();
  expect(toToast([note({ read: true })], new Set(), all)).toBeNull();
  expect(toToast([note()], new Set(), { ...all, problem: false })).toBeNull();
  expect(toToast([note({ kind: 'booking' })], new Set(), all)).toBeNull();
  expect(toToast([note({ kind: 'invoice', refType: 'review' })], new Set(), all)).toBeNull();
});
