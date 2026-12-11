// "Repair companies" (`Providers`, admin): pick the usual one, or add one by email.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { addProvider, listProviders, makeUsual } from '@/data/providers';
import { AUTH_ERRORS } from '@/logic/auth';
import { looksLikeEmail, providerLine } from '@/logic/providers';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, type } from '@/theme/tokens';

export default function Providers() {
  const router = useRouter();
  const client = useQueryClient();
  const profile = useProfile();
  const [email, setEmail] = useState('');
  const query = useQuery({ queryKey: ['providers', profile.id], queryFn: listProviders });
  const refresh = () => client.invalidateQueries({ queryKey: ['providers'] });
  const usual = useMutation({ mutationFn: makeUsual, onSettled: refresh });
  const add = useMutation({
    mutationFn: (address: string) => addProvider(profile.orgId, address),
    onSuccess: () => setEmail(''),
    onSettled: refresh,
  });

  function submit() {
    if (looksLikeEmail(email) && !add.isPending) add.mutate(email);
  }

  if (profile.role !== 'admin') return null;

  return (
    <Screen
      header={
        <Header
          title="Repair companies"
          subtitle="Tap one to make it your usual"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
    >
      {usual.isError || add.isError ? <ErrorText>{AUTH_ERRORS.offline}</ErrorText> : null}
      <QueryState query={query}>
        {(companies) => {
          const saved = companies.filter((c) => c.source === 'saved');
          return saved.length ? (
            <Card>
              {saved.map((company, index) => (
                <Row
                  key={company.id}
                  title={company.name}
                  sub={providerLine(company)}
                  divided={index > 0}
                  right={
                    company.isUsual ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>Usual</Text>
                      </View>
                    ) : null
                  }
                  onPress={() => usual.mutate(company.id)}
                />
              ))}
            </Card>
          ) : null;
        }}
      </QueryState>
      <Text accessibilityRole="header" style={styles.heading}>
        Add a company
      </Text>
      <TextField
        label="Their email"
        placeholder="service@company.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label="Add company" onPress={submit} />
      <Text style={styles.note}>
        Companies you add are asked in future requests. They do not need an account. They just get
        an email.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  note: { ...type.small, color: colors.slate600 },
  badge: {
    backgroundColor: colors.mint100,
    borderRadius: radius.control,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  badgeText: { ...type.small, color: colors.tealDeep },
});
