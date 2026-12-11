// The equipment list, a machine's page and its documents, with the server replaced by fakes.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Profile } from '@/data/auth';
import { emailCompany, getMachine, listMachines, type Machine } from '@/data/equipment';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Detail from '../app/(tabs)/equipment/[id]';
import List from '../app/(tabs)/equipment/index';
import Documents from '../app/documents/[id]';
import Replace from '../app/replace/[id]';

const admin: Profile = {
  id: 'u-dana',
  orgId: 'org',
  role: 'admin',
  name: 'Dana R.',
  username: 'dana',
  locationId: null,
  locationName: null,
  canAddEquipment: true,
};
const james: Profile = {
  ...admin,
  id: 'u-james',
  role: 'logger',
  name: 'James T.',
  locationId: 'gle',
  locationName: 'Glendale',
  canAddEquipment: false,
};

// The countdowns are checked against the demo date, whatever today really is.
jest.mock('@/logic/today', () => ({ today: () => new Date('2026-12-10T00:00:00Z') }));

let mockProfile = admin;
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ status: 'signedIn', profile: mockProfile }),
  useProfile: () => mockProfile,
}));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: 'freezer' }),
}));
jest.mock('@/data/locations', () => ({
  listLocations: jest.fn(async () => [{ id: 'gle', name: 'Glendale', address: '2 Brand' }]),
}));
jest.mock('@/data/equipment', () => ({
  listMachines: jest.fn(),
  getMachine: jest.fn(),
  getInvoiceNumber: jest.fn(async () => '4471'),
  getBusinessName: jest.fn(async () => 'Maple Grill'),
  emailCompany: jest.fn(async () => {}),
  getBookedEstimate: jest.fn(async () => null),
}));
jest.mock('@/data/jobs', () => ({ getJob: jest.fn() }));
jest.mock('@/data/team', () => ({
  getAssetFlowEmail: jest.fn(async () => 'maplegrill@jobs.assetflow.example'),
}));

const arctic = { id: 'arctic', name: 'Arctic Service Co.', email: 'service@arctic.example' };
const repair = (id: string, issue: string, repairedOn: string, totalCents: number) => ({
  id,
  issue,
  repairedOn,
  totalCents,
  partsCents: null,
  laborCents: null,
  partsWarrantyUntil: null,
  companyName: arctic.name,
  company: arctic,
});

const freezer: Machine = {
  id: 'freezer',
  name: 'Walk-in freezer',
  model: 'WF-2200',
  serial: '40918-C',
  area: 'back kitchen',
  locationName: 'Burbank',
  priceCents: 130000,
  replacementCents: 240000,
  nextRepairCents: 40000,
  repairs: [
    repair('gasket', 'Door gasket replaced', '2026-10-03', 14000),
    {
      ...repair('fan', 'Evaporator fan motor', '2026-06-12', 41500),
      partsCents: 11500,
      laborCents: 30000,
      partsWarrantyUntil: '2026-12-20',
    },
    repair('diag', 'Diagnostic and thermostat', '2026-02-20', 58500),
  ],
  coverage: [
    {
      id: '1',
      title: 'Replacement fan motor (parts)',
      covered: true,
      endsOn: '2026-12-20',
      detail: 'Covered until Dec 20, 2026',
    },
    {
      id: '2',
      title: 'Labor on that repair',
      covered: false,
      endsOn: null,
      detail: 'Not covered. The invoice lists no labor guarantee.',
    },
    {
      id: '3',
      title: 'Manufacturer warranty',
      covered: false,
      endsOn: '2026-06-30',
      detail: 'Ended Jun 30, 2026, per the receipt',
    },
  ],
  documents: [
    {
      id: 'a',
      kind: 'invoice',
      title: 'Invoice door gasket',
      date: '2026-10-03',
      amountCents: 14000,
    },
    {
      id: 'b',
      kind: 'invoice',
      title: 'Invoice fan motor',
      date: '2026-06-12',
      amountCents: 41500,
    },
    {
      id: 'c',
      kind: 'invoice',
      title: 'Invoice diagnostic',
      date: '2026-02-20',
      amountCents: 58500,
    },
    {
      id: 'd',
      kind: 'receipt',
      title: 'Purchase receipt',
      date: '2024-03-14',
      amountCents: 130000,
    },
    { id: 'e', kind: 'manual', title: 'Equipment manual', date: '2024-03-14', amountCents: null },
  ],
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(page: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <LocationScopeProvider>
          <ToastProvider>{page}</ToastProvider>
        </LocationScopeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const base = {
  hasOpenRepair: false,
  upkeep: [],
  nextServiceOn: null,
  underContract: false,
  warrantyEndsOn: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = admin;
  jest.mocked(getMachine).mockResolvedValue(freezer);
  jest.mocked(listMachines).mockResolvedValue([
    {
      ...base,
      id: 'fan',
      name: 'Kitchen exhaust fan',
      category: 'other',
      locationName: 'Glendale',
      underContract: true,
    },
    {
      ...base,
      id: 'freezer',
      name: 'Walk-in freezer',
      category: 'refrigeration_ice',
      locationName: 'Burbank',
      hasOpenRepair: true,
    },
  ]);
});

describe('equipment list', () => {
  it('groups machines, shows status and location, and opens the tapped one', async () => {
    await show(<List />);
    await waitFor(() => expect(screen.getByText('Repair open')).toBeTruthy());
    expect(screen.getByText('Under contract')).toBeTruthy();
    expect(screen.getByText('Refrigeration and ice')).toBeTruthy();
    expect(screen.getByText('Burbank')).toBeTruthy();
    expect(screen.queryByText('Cooking')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add equipment' })).toBeTruthy();
    await fireEvent.press(screen.getByText('Kitchen exhaust fan'));
    expect(mockRouter.push).toHaveBeenCalledWith('/equipment/fan');
  });

  it('tells a logger without permission to ask the admin, with no button', async () => {
    mockProfile = james;
    jest.mocked(listMachines).mockResolvedValue([]);
    await show(<List />);
    await waitFor(() => expect(screen.getByText('No equipment at Glendale yet')).toBeTruthy());
    expect(
      screen.getByText(
        'Your admin decides who can add equipment. Ask them if you need a new machine added.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add equipment' })).toBeNull();
  });
});

describe('the freezer page', () => {
  it('matches the spec', async () => {
    await show(<Detail />);
    await waitFor(() => expect(screen.getByText('Walk-in freezer')).toBeTruthy());
    for (const text of [
      'Model WF-2200 · Serial 40918-C · Burbank, back kitchen',
      'Purchased for $1,300',
      '88% of the purchase price',
      'Warranty and coverage',
      'Read from your receipt and invoices when they were added.',
      'Covered until Dec 20, 2026 · 10 days left',
      'Not covered. The invoice lists no labor guarantee.',
      'Ended Jun 30, 2026, per the receipt',
      'Jun 12, 2026 · Arctic Service Co. · Parts $115, labor $300',
      'Parts covered until Dec 20',
      'Receipt, 3 invoices, manual',
      'Snap an invoice',
      'Repair or replace?',
      'Getting close',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByText('Is this covered?')).toBeNull();
  });

  it('lists coverage and repairs in order', async () => {
    await show(<Detail />);
    await waitFor(() => expect(screen.getByText('Walk-in freezer')).toBeTruthy());
    const order = (pattern: RegExp) =>
      screen.getAllByText(pattern).map((node) => String(node.props.children));
    expect(
      order(/^(Replacement fan motor \(parts\)|Labor on that repair|Manufacturer warranty)$/),
    ).toEqual(['Replacement fan motor (parts)', 'Labor on that repair', 'Manufacturer warranty']);
    expect(
      order(/^(Door gasket replaced|Evaporator fan motor|Diagnostic and thermostat)$/),
    ).toEqual(['Door gasket replaced', 'Evaporator fan motor', 'Diagnostic and thermostat']);
  });

  it('emails Arctic about the fan motor and shows Sent', async () => {
    await show(<Detail />);
    await waitFor(() => expect(screen.getByText('Ask Arctic about the fan motor')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Ask Arctic about the fan motor' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled());
    expect(emailCompany).toHaveBeenCalledWith(
      'org',
      arctic,
      'Is the Jun 12 fan motor still covered?',
      expect.stringContaining('Sent for Maple Grill through AssetFlow.'),
    );
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/sent',
      params: {
        company: 'Arctic Service Co.',
        question: 'Is the Jun 12 fan motor still covered?',
        attached: 'Invoice #4471 and serial 40918-C',
        noun: 'freezer',
      },
    });
  });

  it('opens Repair or replace, and hides it for a machine with no replacement price', async () => {
    await show(<Detail />);
    await waitFor(() => expect(screen.getByText('Repair or replace?')).toBeTruthy());
    await fireEvent.press(screen.getByText('Repair or replace?'));
    expect(mockRouter.push).toHaveBeenCalledWith('/replace/freezer');

    jest.mocked(getMachine).mockResolvedValue({ ...freezer, replacementCents: null });
    await show(<Detail />);
    await waitFor(() => expect(screen.getByText('Log a repair')).toBeTruthy());
    expect(screen.queryByText('Repair or replace?')).toBeNull();
  });

  it('hides the admin parts from a logger', async () => {
    mockProfile = { ...james, locationId: 'bur', locationName: 'Burbank' };
    await show(<Detail />);
    await waitFor(() => expect(screen.getByText('Warranty and coverage')).toBeTruthy());
    expect(screen.queryByText('Ask Arctic about the fan motor')).toBeNull();
    expect(screen.queryByText('Repair or replace?')).toBeNull();
    expect(screen.getByText('Log a repair')).toBeTruthy();
  });
});

it('lists the documents with dates and amounts', async () => {
  await show(<Documents />);
  await waitFor(() => expect(screen.getByText('Purchase receipt')).toBeTruthy());
  expect(screen.getByText('Mar 14, 2024 · warranty details')).toBeTruthy();
  expect(screen.getByText('Added Mar 14, 2024')).toBeTruthy();
  expect(screen.getByText('$1,300')).toBeTruthy();
});

describe('Repair or replace', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProfile = admin;
    jest.mocked(getMachine).mockResolvedValue(freezer);
  });

  it('shows the admin the numbers', async () => {
    await show(<Replace />);
    await waitFor(() => expect(screen.getByText('One more big repair tips it')).toBeTruthy());
    expect(screen.getByText('$2,400')).toBeTruthy();
    expect(screen.getByText('$1,200')).toBeTruthy();
    expect(screen.getAllByText(/\$1,140/).length).toBeGreaterThan(0);
    expect(screen.getByText('$1,540')).toBeTruthy();
    expect(screen.getByText('$1,200 is half of a new one')).toBeTruthy();
  });

  it('asks each company that has worked on it for a price', async () => {
    await show(<Replace />);
    await waitFor(() =>
      expect(screen.getByText('Ask providers for replacement prices')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByText('Ask providers for replacement prices'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled());
    expect(emailCompany).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/sent',
      params: {
        kind: 'replace',
        question: 'Price to supply and install a new walk-in freezer, same size as the WF-2200',
        from: 'maplegrill@jobs.assetflow.example',
      },
    });
  });

  it('shows a logger nothing', async () => {
    mockProfile = { ...james, locationId: 'bur', locationName: 'Burbank' };
    await show(<Replace />);
    expect(screen.queryByText('Repair or replace?')).toBeNull();
    expect(screen.queryByText(/\$/)).toBeNull();
  });
});
