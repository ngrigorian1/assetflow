import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { AdminTeam } from '@/components/team/AdminTeam';
import { LoggerTeam } from '@/components/team/LoggerTeam';
import { useProfile, useSession } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, type } from '@/theme/tokens';

export default function Team() {
  const router = useRouter();
  const profile = useProfile();
  const { signOut } = useSession();
  const { subtitle } = useLocationScope();

  return (
    <Screen
      header={
        <Header
          title="Team and account"
          subtitle={subtitle}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
      footer={<Button label="Sign out" variant="secondary" onPress={signOut} />}
    >
      <Card>
        <View style={styles.me}>
          <Avatar name={profile.name} size={56} />
          <View style={styles.meText}>
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.sub}>{subtitle}</Text>
          </View>
        </View>
      </Card>
      {profile.role === 'admin' ? <AdminTeam /> : <LoggerTeam />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  me: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  meText: { flex: 1 },
  name: { ...type.subtitle, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
});
