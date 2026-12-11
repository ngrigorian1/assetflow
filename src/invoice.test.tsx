// Closing the loop: the price check, the emailed invoice, paper invoices, reviews and the
// companies we have used.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Profile } from '@/data/auth';
import { acceptInvoice, getInvoice, listOpenInvoices, type Invoice } from '@/data/invoices';
import {
  getReviewTarget,
  listCompanyHistory,
  listDoneRepairs,
  listReviewsDue,
  logRepair,
  saveReview,
  skipReview,
} from '@/data/repairs';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Repairs from '../app/(tabs)/repairs';
import InvoiceFound from '../app/invoice/[id]';
import LogRepair from '../app/log-repair/[id]';
import PastCompanies from '../app/past-companies';
import PriceCheck from '../app/price-check/[id]';
import VisitReview from '../app/review/[id]';

const dana: Profile = {
  id: 'u-dana',
  orgId: 'org',
  role: 'admin',
  name: 'Dana R.',
  username: 'dana',
  locationId: null,
  locationName: null,
  canAddEquipment: true,
};
const maria: Profile = {
  ...dana,
  id: 'u-maria',
  role: 'logger',
  name: 'Maria S.',
  username: 'maria',
  locationId: 'burbank',
  locationName: 'Burbank',
};
let mockProfile = dana;
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ status: 'signedIn', profile: mockProfile }),
  useProfile: () => mockProfile,
}));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/logic/pace', () => ({ PACE: { read: 1, attached: 1 } }));
jest.mock('@/data/locations', () => ({ listLocations: jest.fn(async () => []) }));
jest.mock('@/data/reports', () => ({ listOpenReports: jest.fn(async () => []) }));
jest.mock('@/data/invoices', () => ({
  listOpenInvoices: jest.fn(),
  getInvoice: jest.fn(),
  acceptInvoice: jest.fn(),
  askAboutInvoice: jest.fn(),
}));
jest.mock('@/data/repairs', () => ({
  listDoneRepairs: jest.fn(),
  listReviewsDue: jest.fn(),
  listCompanyHistory: jest.fn(),
  getReviewTarget: jest.fn(),
  saveReview: jest.fn(),
  skipReview: jest.fn(),
  logRepair: jest.fn(),
}));
jest.mock('@/data/equipment', () => ({
  getMachine: jest.fn(async () => ({
    id: 'freezer',
    name: 'Walk-in freezer',
    repairs: [{ totalCents: 114000 }],
  })),
}));
jest.mock('@/device/pickers', () => ({
  PICKER_ERRORS: { failed: 'failed' },
  CameraError: class extends Error {},
  takePhoto: jest.fn(),
  choosePhotos: jest.fn(),
}));

const ice: Invoice = {
  id: 'i1',
  requestId: 'q1',
  machine: { id: 'ice', name: 'Ice machine', serial: null, locationName: 'Glendale' },
  company: { id: 'cool', name: 'Coolpoint Service', email: 'service@coolpoint.example' },
  number: null,
  date: '2026-11-05',
  totalCents: 31000,
  estimateCents: 24000,
  overByCents: 7000,
  lines: [
    { label: 'Visit fee', cents: 3000 },
    { label: 'Labor', cents: 22000 },
    { label: 'Parts', cents: 6000 },
  ],
  quoteLines: [
    { label: 'Visit fee', cents: 3000 },
    { label: 'Labor', cents: 15000 },
    { label: 'Parts', cents: 6000 },
  ],
  terms: null,
  attached: true,
  accepted: false,
};

const freezer: Invoice = {
  ...ice,
  id: 'i2',
  machine: { id: 'freezer', name: 'Walk-in freezer', serial: '40918-C', locationName: 'Burbank' },
  company: { id: 'bright', name: 'Brightline Refrigeration', email: 'a@brightline.example' },
  number: '2231',
  date: '2026-12-10',
  totalCents: 21500,
  estimateCents: 18000,
  overByCents: 3500,
  lines: [
    { label: 'Visit fee', cents: 3000 },
    { label: 'Labor', cents: 15000 },
    { label: 'Door heater strip (parts)', cents: 3500 },
  ],
  quoteLines: [],
  attached: false,
};

function wrap(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <QueryClientProvider client={client}>
        <ToastProvider>
          <LocationScopeProvider>{children}</LocationScopeProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = dana;
  mockParams = {};
  jest.mocked(listOpenInvoices).mockResolvedValue([ice]);
  jest.mocked(listDoneRepairs).mockResolvedValue([]);
  jest.mocked(listReviewsDue).mockResolvedValue([]);
});

test('the admin sees the invoice alert and "See past companies"', async () => {
  await wrap(<Repairs />);
  expect(await screen.findByText('Ice machine invoice is $70 over the quote')).toBeTruthy();
  expect(screen.getByText('Check it before you pay.')).toBeTruthy();
  await fireEvent.press(screen.getByText('See past companies'));
  expect(mockRouter.push).toHaveBeenCalledWith('/past-companies');
  await fireEvent.press(screen.getByText('Ice machine invoice is $70 over the quote'));
  expect(mockRouter.push).toHaveBeenCalledWith('/price-check/i1');
});

test('Open shows first, and Done switches to the finished repairs', async () => {
  jest.mocked(listDoneRepairs).mockResolvedValue([
    {
      id: 'd1',
      issue: 'Door gasket replaced',
      machineId: 'freezer',
      machineName: 'Walk-in freezer',
      repairedOn: '2026-10-03',
      totalCents: 14000,
    },
  ]);
  await wrap(<Repairs />);
  expect(screen.queryByText('Door gasket replaced')).toBeNull();
  await fireEvent.press(screen.getByText('Done'));
  expect(await screen.findByText('Walk-in freezer · Oct 3')).toBeTruthy();
  await fireEvent.press(screen.getByText('Door gasket replaced'));
  expect(mockRouter.push).toHaveBeenCalledWith('/equipment/freezer');
  // The alert stays put whichever list is showing.
  expect(screen.getByText('Ice machine invoice is $70 over the quote')).toBeTruthy();
});

test('a logger sees neither', async () => {
  mockProfile = maria;
  await wrap(<Repairs />);
  await fireEvent.press(screen.getByText('Done'));
  expect(await screen.findByText('No finished repairs at Burbank yet.')).toBeTruthy();
  expect(screen.queryByText('See past companies')).toBeNull();
  expect(screen.queryByText('Check it before you pay.')).toBeNull();
  expect(listOpenInvoices).not.toHaveBeenCalled();
});

test('the price check compares line by line and accepting goes back to Repairs', async () => {
  mockParams = { id: 'i1' };
  jest.mocked(getInvoice).mockResolvedValue(ice);
  await wrap(<PriceCheck />);
  expect(await screen.findByText('The invoice is $70 higher than the quote.')).toBeTruthy();
  expect(screen.getByLabelText('Labor: quote $150, invoice $220')).toBeTruthy();
  expect(screen.getByLabelText('Total: quote $240, invoice $310')).toBeTruthy();
  expect(screen.getByText('Ask Coolpoint to explain')).toBeTruthy();
  await fireEvent.press(screen.getByText('Accept the invoice'));
  await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/repairs'));
  expect(acceptInvoice).toHaveBeenCalledWith(ice);
});

test('an emailed invoice is read, then attached to the machine', async () => {
  mockParams = { id: 'i2' };
  jest.mocked(getInvoice).mockResolvedValue(freezer);
  await wrap(<InvoiceFound />);
  expect(
    await screen.findByText(
      '$35 more than the $180 estimate. The extra is a door heater strip that was not in the quote.',
    ),
  ).toBeTruthy();
  expect(screen.getByText('#2231 · Dec 10, 2026')).toBeTruthy();
  expect(screen.getByText('Ask Brightline about the difference')).toBeTruthy();
  await fireEvent.press(screen.getByText('Attach to Walk-in freezer'));
  expect(await screen.findByText('Total spent is now $1,355')).toBeTruthy();
  await fireEvent.press(screen.getByText('Back to the freezer'));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith({
    pathname: '/equipment/[id]',
    params: { id: 'freezer', from: '114000' },
  });
});

const target = {
  requestId: 'q1',
  providerId: 'bright',
  company: 'Brightline Refrigeration',
  machineName: 'Walk-in freezer',
  locationName: 'Burbank',
  date: '2026-12-10',
};

test('a review needs a face, then saves it with the note', async () => {
  mockParams = { id: 'q1' };
  jest.mocked(getReviewTarget).mockResolvedValue(target);
  await wrap(<VisitReview />);
  await fireEvent.press(await screen.findByText('Save review'));
  expect(screen.getByText('Pick a face first')).toBeTruthy();
  expect(saveReview).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Good'));
  await fireEvent.changeText(screen.getByLabelText('Anything to remember? (optional)'), 'On time');
  await fireEvent.press(screen.getByText('Save review'));
  await waitFor(() => expect(saveReview).toHaveBeenCalledWith('org', target, 3, 'On time'));
});

test('skipping writes no review', async () => {
  mockParams = { id: 'q1' };
  jest.mocked(getReviewTarget).mockResolvedValue(target);
  await wrap(<VisitReview />);
  await fireEvent.press(await screen.findByText('Skip for now'));
  await waitFor(() => expect(skipReview).toHaveBeenCalledWith('q1'));
  expect(saveReview).not.toHaveBeenCalled();
});

test('past companies: most recent first, one open at a time', async () => {
  const record = (id: string, name: string, date: string, note: string | null) => ({
    id,
    name,
    email: `${id}@example.com`,
    phone: null,
    jobs: [{ date, machine: 'Walk-in freezer' }],
    review: note ? { face: 3, note } : null,
  });
  jest
    .mocked(listCompanyHistory)
    .mockResolvedValue([
      record('b', 'Brightline Refrigeration', '2026-03-18', 'On time'),
      record('a', 'Arctic Service Co.', '2026-10-03', 'Fast and honest'),
      record('c', 'Coolpoint Service', '2026-11-05', null),
    ]);
  await wrap(<PastCompanies />);
  expect(await screen.findByText('3 companies · what you thought')).toBeTruthy();
  expect(screen.getAllByText(/Service|Refrigeration/).map((node) => node.props.children)).toEqual([
    'Coolpoint Service',
    'Arctic Service Co.',
    'Brightline Refrigeration',
  ]);
  await fireEvent.press(screen.getByText('Coolpoint Service'));
  expect(screen.getByText('No note yet. You can rate them after their next visit.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Arctic Service Co.'));
  expect(screen.getByText('Fast and honest')).toBeTruthy();
  expect(screen.queryByText('No note yet. You can rate them after their next visit.')).toBeNull();
});

test('a typed invoice needs what was fixed, then saves', async () => {
  mockParams = { id: 'freezer' };
  await wrap(<LogRepair />);
  await fireEvent.press(screen.getByText('type it in'));
  await fireEvent.changeText(screen.getByLabelText('Cost'), '140');
  await fireEvent.press(screen.getByText('Save repair'));
  expect(screen.getByText('Say what was fixed.')).toBeTruthy();
  expect(logRepair).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('What was fixed'), 'Door gasket replaced');
  await fireEvent.press(screen.getByText('Save repair'));
  await waitFor(() =>
    expect(logRepair).toHaveBeenCalledWith(
      expect.objectContaining({
        machineId: 'freezer',
        issue: 'Door gasket replaced',
        totalCents: 14000,
        source: 'manual',
        photo: null,
      }),
    ),
  );
});
