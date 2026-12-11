import { useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { LocationHeader } from '@/components/LocationHeader';
import { Screen } from '@/components/Screen';
import { canUseDevTools } from '@/logic/devTools';
import { useProfile } from '@/session/SessionProvider';

/** Home. Its cards and lists arrive in M11. */
export default function Home() {
  const router = useRouter();
  const profile = useProfile();

  return (
    <Screen
      inTabs
      header={<LocationHeader />}
      footer={
        canUseDevTools(process.env.EXPO_PUBLIC_DEMO, profile.role) ? (
          <Button label="Dev tools" variant="secondary" onPress={() => router.push('/dev-tools')} />
        ) : undefined
      }
    >
      {null}
    </Screen>
  );
}
