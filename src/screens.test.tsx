// Sign In and Join, with the server replaced by fakes.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { checkAccessCode } from '@/data/auth';
import { AuthError } from '@/logic/auth';

import Join from '../app/join';
import SignIn from '../app/sign-in';

const mockSignIn = jest.fn();
const mockJoin = jest.fn();
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ signIn: mockSignIn, join: mockJoin }),
}));
jest.mock('@/data/auth', () => ({ checkAccessCode: jest.fn() }));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const mockCheck = jest.mocked(checkAccessCode);
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>{page}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe('Sign In', () => {
  it('has the wording from the spec', async () => {
    await show(<SignIn />);
    expect(screen.getByLabelText('AssetFlow')).toBeTruthy();
    for (const text of [
      'New to the team?',
      'I have an access code',
      'From breakdown to back in business.',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it("has no helper line or demo hint (removed at the human's request)", async () => {
    await show(<SignIn />);
    expect(screen.queryByText(/Admin accounts are set up/)).toBeNull();
    expect(screen.queryByText(/log in as dana/i)).toBeNull();
  });

  it('sends the username and password', async () => {
    await show(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'dana');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'not-a-real-one');
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
    expect(mockSignIn).toHaveBeenCalledWith('dana', 'not-a-real-one');
  });

  it('shows a clear error for a wrong password and stays put', async () => {
    mockSignIn.mockRejectedValueOnce(new AuthError('wrong_login'));
    await show(<SignIn />);
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Wrong username or password.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
  });

  it('tells a removed person they have no access', async () => {
    mockSignIn.mockRejectedValueOnce(new AuthError('no_access'));
    await show(<SignIn />);
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText(/no longer has access/)).toBeTruthy();
  });
});

describe('Join', () => {
  it('goes back to Sign In even when it was the first screen opened', async () => {
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await show(<Join />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/sign-in');
  });

  it('confirms the location once the code is complete', async () => {
    mockCheck.mockResolvedValue({ locationName: 'Burbank', addedBy: 'Dana R.' });
    await show(<Join />);
    await fireEvent.changeText(screen.getByLabelText('Access code'), 'kq74f2');
    expect(await screen.findByText('Burbank · Logger')).toBeTruthy();
    expect(
      screen.getByText("Added by Dana R. You will only see Burbank's equipment."),
    ).toBeTruthy();
    expect(mockCheck).toHaveBeenCalledWith('KQ7-4F2');
  });

  it('says when a code was already used', async () => {
    mockCheck.mockRejectedValue(new AuthError('code_used'));
    await show(<Join />);
    await fireEvent.changeText(screen.getByLabelText('Access code'), 'KQ7-4F2');
    expect(await screen.findByText(/This code was already used/)).toBeTruthy();
    expect(screen.queryByText('Burbank · Logger')).toBeNull();
  });

  it('does not create an account while something is missing', async () => {
    await show(<Join />);
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Enter the access code from your admin.')).toBeTruthy();
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('creates the account when everything is filled in', async () => {
    mockCheck.mockResolvedValue({ locationName: 'Burbank', addedBy: 'Dana R.' });
    await show(<Join />);
    await fireEvent.changeText(screen.getByLabelText('Access code'), 'KQ7-4F2');
    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Sam P.');
    await fireEvent.changeText(screen.getByLabelText('Choose a username'), 'sam');
    await fireEvent.changeText(screen.getByLabelText('Choose a password'), 'not-a-real-one');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() =>
      expect(mockJoin).toHaveBeenCalledWith({
        code: 'KQ7-4F2',
        name: 'Sam P.',
        username: 'sam',
        password: 'not-a-real-one',
      }),
    );
  });
});
