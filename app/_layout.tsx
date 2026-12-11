import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { AUTH_ERRORS } from '@/logic/auth';
import { SessionProvider, useSession } from '@/session/SessionProvider';
import { colors, type } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  // If the font fails to load, carry on with the system font rather than hang.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SessionProvider>
          <Routes />
        </SessionProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

/** Signed-out people only ever reach Sign In and Join. */
function Routes() {
  const { status, retry } = useSession();

  if (status === 'loading') return null;
  if (status === 'offline') {
    return (
      <Screen footer={<Button label="Try again" onPress={retry} />}>
        <Text style={styles.offline}>{AUTH_ERRORS.offline}</Text>
      </Screen>
    );
  }

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.slate50 } }}
    >
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="index" />
        <Stack.Screen name="dev-tools" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="join" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({ offline: { ...type.body, color: colors.ink } });
