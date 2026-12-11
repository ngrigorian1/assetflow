// Adding equipment from capture to save, with the camera, reader and server replaced by fakes.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getLocationManager, saveEquipment } from '@/data/addEquipment';
import type { Profile } from '@/data/auth';
import { chooseFile, takePhoto } from '@/device/pickers';
import { integrations } from '@/integrations';
import { MIXER, MIXER_UPKEEP } from '@/integrations/fixtures';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import AddEquipment from '../app/add-equipment';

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
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/data/locations', () => ({
  listLocations: jest.fn(async () =>
    mockProfile.role === 'admin'
      ? [
          { id: 'bur', name: 'Burbank', address: '4120 W Olive Ave' },
          { id: 'gle', name: 'Glendale', address: '218 N Brand Blvd' },
        ]
      : [{ id: 'bur', name: 'Burbank', address: '4120 W Olive Ave' }],
  ),
}));
jest.mock('@/data/addEquipment', () => ({
  getLocationManager: jest.fn(),
  saveEquipment: jest.fn(),
}));
jest.mock('@/device/pickers', () => ({
  CameraError: class extends Error {},
  PICKER_ERRORS: { failed: 'failed' },
  takePhoto: jest.fn(),
  choosePhotos: jest.fn(),
  chooseFile: jest.fn(),
}));
// The phone's dropdown, as plain buttons.
jest.mock('@react-native-picker/picker', () => {
  const React = require('react');
  const { Pressable, Text, View } = require('react-native');
  const Change = React.createContext(() => {});
  function Picker({ children, onValueChange }: Record<string, any>) {
    return React.createElement(
      Change.Provider,
      { value: onValueChange },
      React.createElement(View, null, children),
    );
  }
  Picker.Item = function Item({ label, value }: Record<string, any>) {
    const change = React.useContext(Change);
    return React.createElement(
      Pressable,
      { onPress: () => change(value), accessibilityLabel: `Choose ${label}` },
      React.createElement(Text, null, label),
    );
  };
  return { Picker };
});

const photo = {
  uri: 'file://a.jpg',
  kind: 'photo' as const,
  name: 'a.jpg',
  mimeType: 'image/jpeg',
};
const pdf = {
  uri: 'file://s.pdf',
  kind: 'file' as const,
  name: 'sheet.pdf',
  mimeType: 'application/pdf',
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <LocationScopeProvider>
          <ToastProvider>
            <AddEquipment />
          </ToastProvider>
        </LocationScopeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const press = async (text: string) => fireEvent.press(screen.getByText(text));
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());

async function toConfirm() {
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
  await see('Add more context');
  await press('Read and continue');
  await see('Is this the KitchenAid 7-qt mixer?');
}

const saved = () => jest.mocked(saveEquipment).mock.calls[0]![0];

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = maria;
  jest.mocked(takePhoto).mockResolvedValue([photo]);
  jest.mocked(chooseFile).mockResolvedValue([pdf]);
  jest.mocked(getLocationManager).mockResolvedValue({ id: 'u-maria', name: 'Maria S.' });
  jest.mocked(saveEquipment).mockResolvedValue('new-id');
  jest.spyOn(integrations, 'readEquipmentPhotos').mockResolvedValue([MIXER]);
  jest.spyOn(integrations, 'proposeUpkeep').mockResolvedValue(MIXER_UPKEEP);
});

it('adds the mixer from one photo, with an edited serial', async () => {
  await toConfirm();
  expect(integrations.readEquipmentPhotos).toHaveBeenCalledWith(
    [{ path: 'file://a.jpg', mimeType: 'image/jpeg' }],
    expect.any(Function),
  );
  for (const text of [
    'One quick check on what we read',
    'Mar 14, 2025',
    '$529.00',
    'Mar 14, 2028',
    '3 years from purchase, per the receipt',
    '1 job needs a technician. See Schedule.',
  ]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  await see('1 job from the manual, assigned to Maria S.');
  expect(screen.queryByText('Location')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Edit Serial' }));
  await fireEvent.changeText(screen.getByLabelText('Serial'), 'W99999999');
  await press('Done');
  await see('W99999999');

  await press('Yes, save it');
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/equipment/new-id'));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/equipment');
  expect(saved().locationId).toBe('bur');
  expect(saved().draft.serial).toBe('W99999999');
  expect(saved().items).toEqual([photo]);
  expect(saved().jobs).toHaveLength(2);
});

it('works from one PDF and no photo', async () => {
  await show();
  await press('Choose from photos or files');
  expect(screen.queryByText('Take a photo')).toBeNull();
  await press('Choose a file');
  await see('File · added');
  await press('Read and continue');
  await see('Is this the KitchenAid 7-qt mixer?');
});

it('stays on step 1 and reads nothing when nothing is picked', async () => {
  jest.mocked(takePhoto).mockResolvedValue([]);
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
  expect(screen.getByText('Photograph anything about it')).toBeTruthy();
  expect(screen.queryByText('Read and continue')).toBeNull();
  expect(integrations.readEquipmentPhotos).not.toHaveBeenCalled();
});

it('keeps the photos after "No, retake"', async () => {
  await toConfirm();
  await press('No, retake');
  await see('Add more context');
  expect(screen.getByText('Photo 1 · added')).toBeTruthy();
  expect(screen.getByText('Add another photo (3 left)')).toBeTruthy();
});

it('saves no jobs when upkeep is switched off', async () => {
  await toConfirm();
  await fireEvent(screen.getByLabelText('Upkeep reminders'), 'valueChange', false);
  await see('Off. Add jobs later from the equipment page.');
  expect(screen.queryByText('1 job needs a technician. See Schedule.')).toBeNull();
  await press('Yes, save it');
  await waitFor(() => expect(saveEquipment).toHaveBeenCalled());
  expect(saved().jobs).toEqual([]);
});

it('saves a job changed to weekly, listing only jobs the team can do', async () => {
  await toConfirm();
  await press('See and edit the jobs');
  expect(screen.queryByText('Check the gear grease')).toBeNull();
  await press('Clean the attachment hub');
  await fireEvent.press(screen.getByLabelText('Choose Weekly'));
  await see('Weekly · Maria S.');
  await press('Yes, save it');
  await waitFor(() => expect(saveEquipment).toHaveBeenCalled());
  expect(saved().jobs.find((j) => j.title === 'Clean the attachment hub')?.frequency).toBe(
    'Weekly',
  );
});

it('lets the admin pick the location when looking at all of them', async () => {
  mockProfile = dana;
  await toConfirm();
  await see('Location');
  await press('Location');
  await press('Glendale');
  await press('Yes, save it');
  await waitFor(() => expect(saveEquipment).toHaveBeenCalled());
  expect(saved().locationId).toBe('gle');
});

it('lets the person type everything when the reading fails', async () => {
  jest.spyOn(integrations, 'readEquipmentPhotos').mockRejectedValue(new Error('no'));
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
  await see('Add more context');
  await press('Read and continue');
  await see("We couldn't read this. Type it in.");
  expect(screen.getByRole('button', { name: 'Yes, save it' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Edit Name' }));
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Blender');
  await press('Done');
  expect(screen.getByRole('button', { name: 'Yes, save it' })).toBeEnabled();
});
