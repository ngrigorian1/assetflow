import { useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { KeyRound } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { addLocation, DuplicateLocationError, type Location } from '@/data/locations';
import { addLocationButton } from '@/logic/addLocation';
import { AUTH_ERRORS } from '@/logic/auth';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { useToast } from '@/state/ToastProvider';
import { colors, space, type } from '@/theme/tokens';

export default function AddLocation() {
  const router = useRouter();
  const profile = useProfile();
  const { select } = useLocationScope();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const addressRef = useRef<TextFieldRef>(null);
  const button = addLocationButton(name, address);

  if (profile.role !== 'admin') return <Redirect href="/" />;

  async function save() {
    if (!button.ready || busy) return;
    setBusy(true);
    try {
      const location = await addLocation(profile.orgId, name, address);
      queryClient.setQueryData<Location[]>(['locations', profile.id], (old = []) => [
        ...old,
        location,
      ]);
      select(location.id);
      router.dismissTo('/');
      setTimeout(
        () =>
          toast({
            title: `${location.name} added`,
            sub: 'No equipment yet. Add some, then make an access code for its logger.',
            onPress: () => router.push('/equipment'),
          }),
        300,
      );
    } catch (error) {
      setBusy(false);
      toast(
        error instanceof DuplicateLocationError
          ? { title: `${name.trim()} already exists`, sub: 'Pick a different name' }
          : { title: AUTH_ERRORS.offline },
      );
    }
  }

  return (
    <Screen
      header={
        <Header
          title="Add a location"
          subtitle="Admin only"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
      footer={<Button label={button.label} onPress={save} disabled={!button.ready || busy} />}
    >
      <Text style={styles.heading}>Where is it?</Text>
      <Text style={styles.body}>
        Give it a short name your team will recognize. You can add equipment right after.
      </Text>
      <TextField
        label="Short name"
        placeholder="e.g. Pasadena In-N-Out"
        value={name}
        onChangeText={setName}
        returnKeyType="next"
        onSubmitEditing={() => addressRef.current?.focus()}
      />
      <TextField
        ref={addressRef}
        label="Street address"
        placeholder="123 Main St, Pasadena, CA"
        value={address}
        onChangeText={setAddress}
        textContentType="fullStreetAddress"
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <Text style={styles.body}>
        We use the address to find repair companies near this location.
      </Text>
      <Card>
        <View style={styles.note}>
          <KeyRound size={20} color={colors.navy} />
          <Text style={styles.noteText}>
            A logger gets in with an access code you make for this location in Team. They only see
            this location.
          </Text>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.title, color: colors.ink },
  body: { ...type.body, color: colors.slate700 },
  note: { flexDirection: 'row', gap: space.md, padding: space.lg },
  noteText: { ...type.small, color: colors.slate700, flex: 1 },
});
