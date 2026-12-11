import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { Screen } from '@/components/Screen';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { authMessage } from '@/logic/auth';
import { useSession } from '@/session/SessionProvider';
import { colors, space, type } from '@/theme/tokens';

export default function SignIn() {
  const router = useRouter();
  const { signIn } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextFieldRef>(null);

  async function logIn() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // On success this screen is replaced by Home.
      await signIn(username, password);
    } catch (e) {
      setError(authMessage(e));
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Text style={styles.tagline}>From breakdown to back in business.</Text>}>
      <View style={styles.body}>
        <Text style={styles.brand}>AssetFlow</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Log in
        </Text>
        <TextField
          label="Username"
          placeholder="dana"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          autoComplete="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          placeholder="Your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={logIn}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label="Log in" onPress={logIn} disabled={busy} />
        <Text style={styles.help}>
          {"Admin accounts are set up by your business owner. Ask them if you can't log in."}
        </Text>
        <View style={styles.join}>
          <Text style={styles.joinTitle}>New to the team?</Text>
          <Button
            label="I have an access code"
            variant="secondary"
            onPress={() => router.push('/join')}
          />
        </View>
        {process.env.EXPO_PUBLIC_DEMO === '1' ? (
          <Text style={styles.help}>log in as dana (admin) or maria (logger)</Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.sm, paddingTop: space.xl * 2, gap: space.lg },
  brand: { ...type.display, color: colors.navy },
  title: { ...type.display, color: colors.ink, marginTop: space.lg },
  help: { ...type.small, color: colors.slate500 },
  join: {
    marginTop: space.sm,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.slate200,
    gap: space.sm,
  },
  joinTitle: { ...type.body, color: colors.ink },
  tagline: { ...type.small, color: colors.navy, paddingHorizontal: space.sm },
});
