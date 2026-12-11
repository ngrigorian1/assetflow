import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { canUseDevTools } from '@/logic/devTools';
import { colors, type } from '@/theme/tokens';

export default function Start() {
  const router = useRouter();
  // M2 replaces this screen with Sign In and takes the role from the session.
  const showDevTools = canUseDevTools(process.env.EXPO_PUBLIC_DEMO, 'admin');

  return (
    <Screen
      footer={
        showDevTools ? (
          <Button label="Dev tools" onPress={() => router.push('/dev-tools')} />
        ) : undefined
      }
    >
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.name}>
          AssetFlow
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { ...type.display, color: colors.ink },
});
