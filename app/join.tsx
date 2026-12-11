import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { checkAccessCode } from '@/data/auth';
import {
  addedByLine,
  AUTH_ERRORS,
  authMessage,
  formatAccessCode,
  isCompleteAccessCode,
  joinFormError,
} from '@/logic/auth';
import { useSession } from '@/session/SessionProvider';
import { colors, space, type } from '@/theme/tokens';

export default function Join() {
  const router = useRouter();
  const { join } = useSession();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // As soon as the code is complete, say which location it is for (or why it will not work).
  const preview = useQuery({
    queryKey: ['access-code', code],
    queryFn: () => checkAccessCode(code),
    enabled: isCompleteAccessCode(code),
    retry: false,
    gcTime: 0,
  });

  async function create() {
    if (busy) return;
    const form = { code, name, username, password };
    const problem = joinFormError(form);
    if (problem) {
      setError(AUTH_ERRORS[problem]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await join(form);
    } catch (e) {
      setError(authMessage(e));
      setBusy(false);
    }
  }

  const edit = (set: (value: string) => void) => (value: string) => {
    setError(null);
    set(value);
  };

  return (
    <Screen
      header={
        <Header
          title="Join your team"
          subtitle="Create your account with the code from your admin"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
        />
      }
      footer={
        <>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button label="Create account" onPress={create} disabled={busy} />
        </>
      }
    >
      <TextField
        label="Access code"
        placeholder="KQ7-4F2"
        value={code}
        onChangeText={edit((value) => setCode(formatAccessCode(value)))}
        autoCapitalize="characters"
        autoCorrect={false}
        style={styles.code}
      />
      {preview.data ? (
        <Card>
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>{preview.data.locationName} · Logger</Text>
            <Text style={styles.previewSub}>
              {addedByLine(preview.data.addedBy, preview.data.locationName)}
            </Text>
          </View>
        </Card>
      ) : null}
      {preview.error ? <ErrorText>{authMessage(preview.error)}</ErrorText> : null}
      <TextField
        label="Your name"
        placeholder="Maria S."
        value={name}
        onChangeText={edit(setName)}
        textContentType="name"
        autoComplete="name"
      />
      <TextField
        label="Choose a username"
        placeholder="maria"
        value={username}
        onChangeText={edit(setUsername)}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        autoComplete="username-new"
      />
      <TextField
        label="Choose a password"
        placeholder="At least 8 characters"
        value={password}
        onChangeText={edit(setPassword)}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: type.title.fontSize, fontFamily: type.subtitle.fontFamily, letterSpacing: 2 },
  preview: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
  previewTitle: { ...type.body, color: colors.ink },
  previewSub: { ...type.small, color: colors.slate500 },
});
