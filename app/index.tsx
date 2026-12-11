import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { canUseDevTools } from '@/logic/devTools';
import { useProfile, useSession } from '@/session/SessionProvider';
import { colors, space, type } from '@/theme/tokens';

/** A placeholder Home. The tab bar arrives in M3 and the real Home in M11. */
export default function Home() {
  const router = useRouter();
  const { signOut } = useSession();
  const profile = useProfile();
  const role = profile.role === 'admin' ? 'Admin' : 'Logger';

  return (
    <Screen
      header={
        <Header
          title={profile.locationName ?? 'All locations'}
          subtitle={profile.locationName ? `${role} · ${profile.locationName}` : role}
        />
      }
      footer={
        <>
          {canUseDevTools(process.env.EXPO_PUBLIC_DEMO, profile.role) ? (
            <Button label="Dev tools" onPress={() => router.push('/dev-tools')} />
          ) : null}
          <Button label="Sign out" variant="secondary" onPress={signOut} />
        </>
      }
    >
      <View style={styles.center}>
        <Text style={styles.name}>{profile.name}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  name: { ...type.title, color: colors.ink },
});
