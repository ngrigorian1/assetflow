// Reporting a problem and handing it to the admin, with the server replaced by a fake.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Profile } from '@/data/auth';
import {
  getReport,
  listOpenReports,
  listReportable,
  saveSteps,
  sendReport,
  type Report,
} from '@/data/reports';
import { integrations } from '@/integrations';
import { thingsToTry } from '@/logic/report';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Home from '../app/(tabs)/index';
import Repairs from '../app/(tabs)/repairs';
import ReportProblem from '../app/report-problem';
import RequestService from '../app/request-service/[id]';
import Sent from '../app/sent';
import ThingsToTry from '../app/things-to-try/[id]';

const maria: Profile = {
  id: 'u-maria',
  orgId: 'org',
  role: 'logger',
  name: 'Maria S.',
  username: 'maria',
  locationId: 'bur',
  locationName: 'Burbank',
  canAddEquipment: true,
};
const dana: Profile = {
  ...maria,
  id: 'u-dana',
  role: 'admin',
  name: 'Dana R.',
  username: 'dana',
  locationId: null,
  locationName: null,
};

let mockProfile = maria;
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
  useFocusEffect: () => {},
}));
jest.mock('@/data/upkeep', () => ({
  getSchedule: jest.fn(async () => ({ tasks: [], exceptions: [], visits: [] })),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/data/locations', () => ({
  listLocations: jest.fn(async () => [{ id: 'bur', name: 'Burbank', address: '4120 W Olive Ave' }]),
}));
jest.mock('@/data/reports', () => ({
  listReportable: jest.fn(),
  sendReport: jest.fn(),
  getReport: jest.fn(),
  saveSteps: jest.fn(),
  listOpenReports: jest.fn(),
  listFixedReports: jest.fn(async () => []),
  getPersonName: jest.fn(async () => 'Maria S.'),
  getAdminName: jest.fn(async () => 'Dana R.'),
}));
jest.mock('@/data/team', () => ({
  getAssetFlowEmail: jest.fn(async () => 'maplegrill@jobs.assetflow.example'),
}));
jest.mock('@/data/providers', () => ({ listProviders: jest.fn(async () => []) }));
jest.mock('@/device/pickers', () => ({
  CameraError: class extends Error {},
  PICKER_ERRORS: { failed: 'failed' },
  takePhoto: jest.fn(),
  choosePhotos: jest.fn(),
}));
jest.mock('@/components/LocationHeader', () => ({ LocationHeader: () => null }));

const freezer = {
  id: 'e-freezer',
  name: 'Walk-in freezer',
  locationId: 'bur',
  locationName: 'Burbank',
};
const mixer = {
  id: 'e-mixer',
  name: 'KitchenAid 7-qt mixer',
  locationId: 'bur',
  locationName: 'Burbank',
};

const steps = (done: number) =>
  thingsToTry('cold', 0).map((item, index) => ({
    title: item.title,
    tried: item.tried,
    done: index < done,
  }));

const report = (change: Partial<Report> = {}): Report => ({
  id: 'r1',
  symptom: 0,
  detail: null,
  steps: steps(2),
  reportedBy: maria.id,
  machine: {
    id: 'e-freezer',
    name: 'Walk-in freezer',
    kind: 'cold',
    model: 'WF-2200',
    serial: '40918-C',
    locationName: 'Burbank',
    locationAddress: '4120 W Olive Ave',
    repairCount: 3,
    history: ['2026-10-03: Door gasket replaced', '2026-06-12: Evaporator fan motor'],
  },
  ...change,
});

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

const press = async (text: string) => fireEvent.press(screen.getByText(text));
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = maria;
  mockParams = {};
  jest.mocked(listReportable).mockResolvedValue([freezer, mixer]);
  jest.mocked(sendReport).mockResolvedValue('r1');
  jest.mocked(saveSteps).mockResolvedValue();
  jest.mocked(getReport).mockResolvedValue(report({ steps: [] }));
  jest.mocked(listOpenReports).mockResolvedValue([]);
  jest
    .spyOn(integrations, 'proposeThingsToTry')
    .mockImplementation(async (kind, symptom) => thingsToTry(kind, symptom));
});

describe('Report a problem', () => {
  it('sends the first machine running warm unless something else is picked', async () => {
    await show(<ReportProblem />);
    await see('Which machine?');
    expect(screen.getByRole('button', { name: 'Running warm' })).toBeSelected();
    expect(screen.getByText('More detail (optional)')).toBeTruthy();
    expect(screen.getByText('Your manager is notified right away.')).toBeTruthy();
    await press('Send report');
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/things-to-try/r1'));
    expect(jest.mocked(sendReport).mock.calls[0]![0]).toMatchObject({
      machine: freezer,
      symptom: 0,
      detail: '',
      photo: null,
    });
  });

  it('starts on the machine it was opened from, and lets another be picked', async () => {
    mockParams = { machine: mixer.id };
    await show(<ReportProblem />);
    await see('KitchenAid 7-qt mixer');
    await press('KitchenAid 7-qt mixer');
    await press('Walk-in freezer');
    await press('Leaking');
    await press('Send report');
    await waitFor(() => expect(sendReport).toHaveBeenCalled());
    expect(jest.mocked(sendReport).mock.calls[0]![0]).toMatchObject({
      machine: freezer,
      symptom: 2,
    });
  });

  it('will not send "Something else" without a description', async () => {
    await show(<ReportProblem />);
    await see('Which machine?');
    await press('Other');
    expect(screen.getByText('Describe the problem (required)')).toBeTruthy();
    await press('Send report');
    await see('Add a few words about what is happening.');
    expect(sendReport).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Describe the problem (required)'),
      'Door handle is loose',
    );
    await press('Send report');
    await waitFor(() => expect(sendReport).toHaveBeenCalled());
  });

  it('says so when the location has no equipment', async () => {
    jest.mocked(listReportable).mockResolvedValue([]);
    await show(<ReportProblem />);
    await see('No equipment at Burbank yet. Add equipment first, then you can report problems.');
    expect(screen.queryByText('Send report')).toBeNull();
  });
});

describe('Things to try', () => {
  beforeEach(() => {
    mockParams = { id: 'r1' };
  });

  it('saves exactly the ticked steps and tells the manager', async () => {
    await show(<ThingsToTry />);
    await see('Shut the door all the way');
    expect(screen.getByText('Walk-in freezer · Running warm')).toBeTruthy();
    await press('Shut the door all the way');
    await press('Move anything blocking the vents');
    expect(screen.queryByText('Still a problem. Request service')).toBeNull();
    await press('Still a problem. Tell my manager');
    await waitFor(() => expect(saveSteps).toHaveBeenCalledWith('r1', steps(2), false));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/sent',
      params: { kind: 'mgr', report: 'r1' },
    });
  });

  it('tells the suggester what was typed and what was repaired before', async () => {
    jest.mocked(getReport).mockResolvedValue(report({ symptom: 5, detail: 'Bowl lock is loose' }));
    await show(<ThingsToTry />);
    await see('Switch it off for one minute, then on');
    expect(integrations.proposeThingsToTry).toHaveBeenCalledWith(
      'cold',
      5,
      'Walk-in freezer',
      ['2026-10-03: Door gasket replaced', '2026-06-12: Evaporator fan motor'],
      'Bowl lock is loose',
    );
  });

  it('closes the report when it is working now', async () => {
    await show(<ThingsToTry />);
    await see('Shut the door all the way');
    await press("It's working now");
    await waitFor(() => expect(saveSteps).toHaveBeenCalledWith('r1', steps(0), true));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
  });

  it('shows it is thinking while the list is on its way', async () => {
    let arrive = () => {};
    jest.spyOn(integrations, 'proposeThingsToTry').mockReturnValue(
      new Promise((resolve) => {
        arrive = () => resolve(thingsToTry('cold', 0));
      }),
    );
    await show(<ThingsToTry />);
    await see('Thinking about your walk-in freezer');
    await act(async () => arrive());
    await see('Shut the door all the way');
  });

  it('uses the fixed list when the suggestions fail', async () => {
    jest.spyOn(integrations, 'proposeThingsToTry').mockRejectedValue(new Error('no'));
    await show(<ThingsToTry />);
    await see('Keep the door shut for 30 minutes');
  });

  it('takes an admin on to Request service', async () => {
    mockProfile = dana;
    await show(<ThingsToTry />);
    await see('Shut the door all the way');
    await press('Still a problem. Request service');
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/request-service/r1'));
  });
});

describe('Sent to the manager', () => {
  it('names the admin and counts the steps', async () => {
    mockParams = { kind: 'mgr', report: 'r1' };
    jest.mocked(getReport).mockResolvedValue(report());
    await show(<Sent />);
    await see('Your manager has been told');
    for (const text of [
      'Dana will see it right away and choose a repair person. You can follow along on the Repairs tab.',
      'Walk-in freezer: running warm',
      'Steps you completed',
      '2 steps',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    await press('Back to home');
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
  });
});

describe('The handoff', () => {
  it("opens a logger's report on Request service, never on Things to try", async () => {
    mockProfile = dana;
    jest.mocked(listOpenReports).mockResolvedValue([
      {
        id: 'r1',
        machineName: 'Walk-in freezer',
        locationName: 'Burbank',
        symptom: 0,
        detail: null,
        reportedBy: maria.id,
        request: null,
      },
    ]);
    await show(<Repairs />);
    await see('Burbank · Running warm');
    await press('Ready for quotes');
    expect(mockRouter.push).toHaveBeenCalledWith('/request-service/r1');
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });

  it('says who did the steps, and Back goes Home', async () => {
    mockProfile = dana;
    mockParams = { id: 'r1' };
    jest.mocked(getReport).mockResolvedValue(report());
    await show(<RequestService />);
    await see('Completed by Maria S.');
    for (const text of [
      'Walk-in freezer · Running warm',
      'WF-2200 · Serial 40918-C',
      '3, with parts and invoices',
      '2 steps',
      'maplegrill@jobs.assetflow.example',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('says "Completed by you" for the admin\'s own report, and Back goes back', async () => {
    mockProfile = dana;
    mockParams = { id: 'r1' };
    jest.mocked(getReport).mockResolvedValue(report({ reportedBy: dana.id, steps: steps(1) }));
    await show(<RequestService />);
    await see('Completed by you');
    expect(screen.getByText('1 step')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  });

  it("shows a logger's own open report on their Home", async () => {
    jest.mocked(listOpenReports).mockResolvedValue([
      {
        id: 'r1',
        machineName: 'Walk-in freezer',
        locationName: 'Burbank',
        symptom: 0,
        detail: null,
        reportedBy: maria.id,
        request: null,
      },
      {
        id: 'r2',
        machineName: 'Dish machine',
        locationName: 'Burbank',
        symptom: 2,
        detail: null,
        reportedBy: 'someone-else',
        request: null,
      },
    ]);
    await show(<Home />);
    await see('Walk-in freezer: report open');
    expect(screen.getByText('Your manager has been told.')).toBeTruthy();
    expect(screen.getByText('Something not working?')).toBeTruthy();
    expect(screen.queryByText('Dish machine: report open')).toBeNull();
  });
});
