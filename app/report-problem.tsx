// "Report a problem" (`Report_Problem`): which machine, what is happening, then send.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { PhotoBox } from '@/components/report/PhotoBox';
import { SymptomPicker } from '@/components/report/SymptomPicker';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { listReportable, sendReport } from '@/data/reports';
import type { Symptom } from '@/integrations/types';
import { AUTH_ERRORS } from '@/logic/auth';
import type { Context } from '@/logic/capture';
import { canSendReport, needsDescription } from '@/logic/report';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

export default function ReportProblem() {
  const router = useRouter();
  const profile = useProfile();
  const client = useQueryClient();
  const { scope, selected, title } = useLocationScope();
  // Set when opened from a machine's page.
  const { machine: preset } = useLocalSearchParams<{ machine?: string }>();
  const [picked, setPicked] = useState<string | null>(preset ?? null);
  const [picking, setPicking] = useState(false);
  const [symptom, setSymptom] = useState<Symptom>(0);
  const [detail, setDetail] = useState('');
  const [photo, setPhoto] = useState<Context | null>(null);
  const [missing, setMissing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['reportable', profile.id, scope],
    queryFn: () => listReportable(scope),
  });
  const machines = query.data ?? [];
  const machine = machines.find((m) => m.id === picked) ?? machines[0] ?? null;
  // With every location on screen, each machine says where it is.
  const label = (m: { name: string; locationName: string }) =>
    scope ? m.name : `${m.name} · ${m.locationName}`;
  const where = selected?.name ?? (profile.role === 'logger' ? title : null);

  async function send() {
    if (!machine || sending) return;
    if (!canSendReport(symptom, detail)) {
      setMissing(true);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const id = await sendReport({ orgId: profile.orgId, machine, symptom, detail, photo });
      await client.invalidateQueries();
      // The report is sent, so Back from the next screen leaves the form behind.
      router.replace(`/things-to-try/${id}`);
    } catch {
      setError(AUTH_ERRORS.offline);
      setSending(false);
    }
  }

  return (
    <Screen
      header={
        <Header
          title="Report a problem"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
      footer={
        machine ? (
          <>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Button label="Send report" onPress={send} disabled={sending} />
            <Text style={styles.hint}>Your manager is notified right away.</Text>
          </>
        ) : undefined
      }
    >
      <QueryState query={query}>
        {() =>
          machine ? (
            <>
              <Text accessibilityRole="header" style={styles.heading}>
                Which machine?
              </Text>
              <Card>
                <Row title={label(machine)} onPress={() => setPicking(true)} />
              </Card>

              <Text accessibilityRole="header" style={styles.heading}>
                {"What's happening?"}
              </Text>
              <SymptomPicker
                value={symptom}
                onChange={(next) => {
                  setSymptom(next);
                  setMissing(false);
                }}
              />

              <View style={styles.detail}>
                <TextField
                  label={
                    needsDescription(symptom)
                      ? 'Describe the problem (required)'
                      : 'More detail (optional)'
                  }
                  placeholder={
                    needsDescription(symptom)
                      ? 'What is happening? A few words is enough.'
                      : 'Since when, what you have tried, any error codes'
                  }
                  value={detail}
                  onChangeText={(next) => {
                    setDetail(next);
                    if (next.trim()) setMissing(false);
                  }}
                  multiline
                  // Without this the keyboard has no way to close and covers "Send report".
                  returnKeyType="done"
                  submitBehavior="blurAndSubmit"
                  style={styles.input}
                />
                {missing ? <ErrorText>Add a few words about what is happening.</ErrorText> : null}
              </View>

              <PhotoBox photo={photo} onChange={setPhoto} />
            </>
          ) : (
            <Text style={styles.empty}>
              {`No equipment${where ? ` at ${where}` : ''} yet. Add equipment first, then you can report problems.`}
            </Text>
          )
        }
      </QueryState>

      <BottomSheet visible={picking} onClose={() => setPicking(false)}>
        {/* A long list of machines scrolls instead of running off the screen. */}
        <View style={styles.sheet}>
          <ScrollView>
            {machines.map((m, index) => (
              <Row
                key={m.id}
                title={label(m)}
                onPress={() => {
                  setPicked(m.id);
                  setPicking(false);
                }}
                divided={index > 0}
              />
            ))}
          </ScrollView>
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  detail: { gap: space.xs },
  input: { height: target.button * 2, paddingTop: space.md, textAlignVertical: 'top' },
  hint: { ...type.small, color: colors.slate500, textAlign: 'center' },
  empty: { ...type.body, color: colors.slate600 },
  sheet: { maxHeight: 420 },
});
