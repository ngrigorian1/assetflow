import { Stack } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { AUTH_ERRORS } from '@/logic/auth';
import { colors, type } from '@/theme/tokens';

import { useSession } from './SessionProvider';

/** Signed-out people only ever reach Sign In and Join. */
export function Routes() {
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
      {/* Without redirectTo, signing out lands on Join (first alphabetically). */}
      <Stack.Protected guard={status === 'signedIn'} redirectTo="/sign-in">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="team" />
        <Stack.Screen name="add-location" />
        <Stack.Screen name="add-equipment" />
        <Stack.Screen name="documents/[id]" />
        <Stack.Screen name="sent" />
        <Stack.Screen name="report-problem" />
        <Stack.Screen name="things-to-try/[id]" />
        {/* No swipe back: the Back button decides where to go (Home for a taken-over report). */}
        <Stack.Screen name="request-service/[id]" options={{ gestureEnabled: false }} />
        {/* No swipe back: leaving while the emails are going out is not allowed. */}
        <Stack.Screen name="dispatch/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="providers" />
        <Stack.Screen name="job/[id]" />
        <Stack.Screen name="offers/[id]" />
        <Stack.Screen name="thread/[id]" />
        {/* No swipe back to the offers: the choice has been made. */}
        <Stack.Screen name="approved/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="brief/[id]" />
        <Stack.Screen name="upkeep" />
        <Stack.Screen name="invoice/[id]" />
        <Stack.Screen name="price-check/[id]" />
        <Stack.Screen name="log-repair/[id]" />
        <Stack.Screen name="review/[id]" />
        <Stack.Screen name="past-companies" />
        <Stack.Screen name="replace/[id]" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="dev-tools" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'} redirectTo="/">
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="join" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({ offline: { ...type.body, color: colors.ink } });
