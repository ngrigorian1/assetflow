// "Dispatch": find companies, pick who gets the email, read it, send it (SPEC 6.5, 15.5).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { CheckRow } from '@/components/request/CheckRow';
import { StagedList, type Stage } from '@/components/request/StagedList';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { loadPrefs } from '@/data/preferences';
import { listProviders } from '@/data/providers';
import { scheduleDemoReplies, type Arrived } from '@/data/replies';
import { getServiceJob, sendRequest, type Recipient, type ServiceJob } from '@/data/requests';
import { integrations, type FoundCompany } from '@/integrations';
import { buildRequestEmail } from '@/logic/email';
import { PACE } from '@/logic/pace';
import {
  companyCount,
  nearbyLine,
  rankSaved,
  ratingLine,
  savedLine,
  toLine,
  type Company,
} from '@/logic/providers';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, space, type } from '@/theme/tokens';

type Step = 'finding' | 'pick' | 'drafting' | 'review' | 'sending';
const TITLES: Record<Step, string> = {
  finding: 'Finding companies',
  pick: 'Choose companies',
  drafting: 'Writing the email',
  review: 'Check the email',
  sending: 'Sending',
};
const NOTHING_SENT = "Couldn't send. Nothing was sent. Try again.";
const SHOWN = 3;
const RADIUS_MILES = 15;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Counts up once per `ms` while active, stopping at `end`. */
function useTicker(active: boolean, end: number, ms: number) {
  const [count, setCount] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setCount(0);
  }
  useEffect(() => {
    if (!active || count >= end) return;
    const timer = setTimeout(() => setCount(count + 1), ms);
    return () => clearTimeout(timer);
  }, [active, count, end, ms]);
  return count;
}

function findStages(job: ServiceJob): Stage[] {
  const { locationName, locationAddress, name } = job.machine;
  return [
    {
      label: `Searching near ${locationName}`,
      sub: locationAddress
        ? `Within ${RADIUS_MILES} miles of ${locationAddress}`
        : `Within ${RADIUS_MILES} miles`,
    },
    { label: `Checking they repair ${name.toLowerCase()}s`, sub: 'Reading their websites' },
    { label: 'Looking up hours and ratings', sub: 'Public listings' },
    { label: 'Removing companies you already have', sub: 'So you do not get duplicates' },
  ];
}

function draftStages(job: ServiceJob): Stage[] {
  if (job.kind === 'upkeep') {
    return [
      { label: 'Reading the manual', sub: 'What it says about this job' },
      { label: 'Adding the job', sub: job.title },
      { label: 'Writing the email', sub: 'In your voice, from your AssetFlow email' },
    ];
  }
  const n = job.machine.repairCount;
  return [
    {
      label: 'Reading the repair history',
      sub: n ? `${n} past ${n === 1 ? 'repair' : 'repairs'} and the invoices` : 'No repairs yet',
    },
    { label: 'Adding what you already tried', sub: 'Steps you completed' },
    { label: 'Setting your priority and deadline', sub: 'So replies are easy to compare' },
    { label: 'Writing the email', sub: 'In your voice, from your AssetFlow email' },
  ];
}

type Params = {
  id: string;
  upkeep?: string;
  day?: string;
  picked?: string;
  all?: string;
  nearby?: string;
};

export default function Dispatch() {
  const router = useRouter();
  const client = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const params = useLocalSearchParams<Params>();
  const search = params.nearby === '1';

  const query = useQuery({
    queryKey: ['dispatch', profile.id, params.id],
    queryFn: async () => {
      const [job, companies] = await Promise.all([
        getServiceJob(params.id, !!params.upkeep, profile),
        listProviders(),
      ]);
      if (!job) return null;
      const saved = rankSaved(companies.filter((c) => c.source === 'saved'));
      return { job, saved: params.all ? saved : saved.slice(0, SHOWN), everySaved: saved };
    },
  });
  const job = query.data?.job;

  const nearby = useQuery({
    queryKey: ['nearby', profile.id, params.id],
    enabled: search && !!query.data,
    queryFn: () =>
      integrations.findNearbyCompanies(
        query.data!.job.machine.locationAddress,
        query.data!.job.machine.kind,
        RADIUS_MILES,
        query.data!.everySaved.map((c) => c.email),
      ),
  });
  const found: FoundCompany[] = nearby.data ?? [];

  const [step, setStep] = useState<Step>(search ? 'finding' : 'pick');
  const [picked, setPicked] = useState(() => (params.picked ?? '').split(',').filter(Boolean));
  const [skipped, setSkipped] = useState<string[]>([]);
  const [edited, setEdited] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [sendingIndex, setSendingIndex] = useState(0);
  const busy = useRef(false);

  const findTick = useTicker(step === 'finding' && !!job, 4, PACE.find);
  const drafting = job ? draftStages(job) : [];
  const draftTick = useTicker(step === 'drafting', drafting.length, PACE.draft);

  // Move on when the steps have played and, for the search, the answer is in.
  if (step === 'finding' && findTick >= 4 && !nearby.isPending) setStep('pick');
  if (step === 'drafting' && drafting.length && draftTick >= drafting.length) setStep('review');

  const chosenSaved: Company[] = query.data?.saved.filter((c) => picked.includes(c.id)) ?? [];
  const chosenFound = found.filter((c) => !skipped.includes(c.email));
  const to: Recipient[] = [
    ...chosenSaved.map((c) => ({ id: c.id, name: c.name, email: c.email })),
    ...chosenFound.map((c) => ({ name: c.name, email: c.email, found: c })),
  ];

  const written = job
    ? buildRequestEmail({
        machineName: job.machine.name,
        locationName: job.machine.locationName,
        model: job.machine.model,
        serial: job.machine.serial,
        neededBy: params.day ?? null,
        senderName: profile.name,
        ...(job.kind === 'upkeep'
          ? { kind: 'upkeep', job: job.title }
          : {
              kind: 'repair',
              symptom: job.symptom,
              detail: job.detail,
              completedSteps: job.completedSteps,
              stepsBy: job.stepsBy,
              repairCount: job.machine.repairCount,
              lastRepairOn: job.machine.lastRepairOn,
            }),
      })
    : { subject: '', body: '' };
  const body = edited ?? written.body;

  /** A reply came in. Say so, unless that switch is off in Team. */
  async function announce({ requestId, title, sub }: Arrived) {
    void client.invalidateQueries({ queryKey: ['job'] });
    void client.invalidateQueries({ queryKey: ['openReports'] });
    if ((await loadPrefs(profile.id)).reply) {
      toast({ title, sub, onPress: () => router.push(`/offers/${requestId}`) });
    }
  }

  async function send() {
    if (!job || busy.current) return;
    busy.current = true;
    setError('');
    setSendingIndex(0);
    setStep('sending');
    try {
      const { requestId, failed } = await sendRequest(
        {
          orgId: profile.orgId,
          job,
          neededBy: params.day ?? null,
          subject: written.subject,
          body,
          to,
        },
        async (index) => {
          setSendingIndex(index);
          await wait(PACE.send);
        },
      );
      if (failed.length) {
        setError(
          failed.length === to.length
            ? NOTHING_SENT
            : `Couldn't send to ${toLine(failed).replace(/\.$/, '')}. Try again.`,
        );
        setStep('review');
        return;
      }
      setSendingIndex(to.length);
      await wait(PACE.send);
      // Back on the repair's own page, with Repairs underneath it.
      router.dismissTo('/repairs');
      router.push(`/job/${requestId}`);
      void scheduleDemoReplies(requestId, announce).catch(() => {});
      // Not awaited: the lists refresh while the person is already looking at them.
      void client.invalidateQueries({ queryKey: ['openReports'] });
    } catch {
      setError(NOTHING_SENT);
      setStep('review');
    } finally {
      busy.current = false;
    }
  }

  function back() {
    if (step === 'review' || step === 'drafting') setStep('pick');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (profile.role !== 'admin') return null;

  const sent = sendingIndex >= to.length;

  let footer = null;
  if (job && step === 'pick') {
    footer = (
      <>
        <Button
          label={to.length ? `Write the email to ${companyCount(to.length)}` : 'Pick at least one'}
          disabled={!to.length}
          onPress={() => {
            setEdited(null);
            setEditing(null);
            setError('');
            setStep('drafting');
          }}
        />
        <Button label="Back" variant="secondary" onPress={back} />
      </>
    );
  } else if (job && step === 'review' && editing === null) {
    footer = (
      <>
        <Button label={error ? 'Try again' : `Send to ${companyCount(to.length)}`} onPress={send} />
        <Button label="Change who gets it" variant="secondary" onPress={() => setStep('pick')} />
      </>
    );
  }

  return (
    <Screen
      header={
        <Header
          title={TITLES[step]}
          subtitle={job ? `${job.machine.name} · ${job.machine.locationName}` : undefined}
          onBack={step === 'sending' ? undefined : back}
        />
      }
      footer={footer}
    >
      <QueryState query={query}>
        {(data) => {
          if (!data) return null;
          if (step === 'finding') {
            const words = [
              `Looking near ${data.job.machine.locationName}`,
              'Checking who can fix this',
              'Almost there',
            ];
            return (
              <>
                <View style={styles.thinking}>
                  <ActivityIndicator color={colors.tealDark} />
                  <Text style={styles.text}>{words[Math.min(findTick, 2)]}</Text>
                </View>
                <StagedList stages={findStages(data.job)} current={findTick} />
                <Text style={styles.note}>
                  {findTick < 4 || nearby.isPending
                    ? 'Searching…'
                    : `Found ${companyCount(found.length)} you have not used`}
                </Text>
              </>
            );
          }
          if (step === 'drafting') {
            return <StagedList stages={drafting} current={draftTick} />;
          }
          if (step === 'sending') {
            return (
              <>
                <Text accessibilityRole="header" style={styles.heading}>
                  {sent ? 'Sent' : `Sending from ${data.job.from}`}
                </Text>
                <StagedList
                  current={sendingIndex}
                  stages={to.map((company, index) => ({
                    label: company.name,
                    sub:
                      index < sendingIndex
                        ? 'Sent'
                        : index === sendingIndex
                          ? 'Sending…'
                          : 'Waiting',
                  }))}
                />
              </>
            );
          }
          if (step === 'pick') {
            return (
              <>
                <Text accessibilityRole="header" style={styles.heading}>
                  Pick who to email
                </Text>
                <Text style={styles.text}>
                  Each company gets its own email. They cannot see each other or each other’s
                  replies.
                </Text>
                {data.saved.length ? (
                  <>
                    <Text accessibilityRole="header" style={styles.heading}>
                      Companies you have used
                    </Text>
                    <Card>
                      {data.saved.map((company, index) => (
                        <CheckRow
                          key={company.id}
                          title={company.name}
                          lines={[savedLine(company), ratingLine(company.review)]}
                          checked={picked.includes(company.id)}
                          divided={index > 0}
                          onToggle={() => setPicked((list) => toggle(list, company.id))}
                        />
                      ))}
                    </Card>
                  </>
                ) : null}
                {search && found.length ? (
                  <>
                    <Text accessibilityRole="header" style={styles.heading}>
                      {`Near ${data.job.machine.locationName}`}
                    </Text>
                    <Card>
                      {found.map((company, index) => (
                        <CheckRow
                          key={company.email}
                          title={company.name}
                          lines={[nearbyLine(company.rating, company.distanceMiles)]}
                          checked={!skipped.includes(company.email)}
                          divided={index > 0}
                          onToggle={() => setSkipped((list) => toggle(list, company.email))}
                        />
                      ))}
                    </Card>
                  </>
                ) : null}
              </>
            );
          }
          const names = to.map((c) => c.name);
          return (
            <>
              {error ? <ErrorText>{error}</ErrorText> : null}
              <Card>
                <View style={styles.part}>
                  <Text style={styles.note}>From</Text>
                  <Text style={styles.value}>{data.job.from}</Text>
                </View>
                <View style={[styles.part, styles.divided]}>
                  <Text style={styles.note}>To</Text>
                  <Text style={styles.value}>{`${companyCount(to.length)}, sent separately`}</Text>
                  <Text style={styles.note}>{toLine(names)}</Text>
                </View>
                <View style={[styles.part, styles.divided]}>
                  <Text style={styles.note}>Subject</Text>
                  <Text style={styles.value}>{written.subject}</Text>
                </View>
                <View style={[styles.part, styles.divided]}>
                  {editing === null ? (
                    <>
                      <Text style={styles.text}>{body}</Text>
                      <Button
                        label="Edit email"
                        variant="secondary"
                        onPress={() => setEditing(body)}
                      />
                    </>
                  ) : (
                    <>
                      <TextField
                        label="Email message"
                        value={editing}
                        onChangeText={setEditing}
                        multiline
                        style={styles.editor}
                      />
                      <Button
                        label="Save changes"
                        disabled={!editing.trim()}
                        onPress={() => {
                          setEdited(editing);
                          setEditing(null);
                        }}
                      />
                      <Button
                        label="Start over"
                        variant="secondary"
                        onPress={() => {
                          setEdited(null);
                          setEditing(null);
                        }}
                      />
                    </>
                  )}
                </View>
              </Card>
              <Text style={styles.note}>
                Each company gets its own copy, sent separately. Nothing goes out until you tap
                Send.
              </Text>
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

const toggle = (list: string[], item: string) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { ...type.body, color: colors.slate700 },
  note: { ...type.small, color: colors.slate500 },
  value: { ...type.body, color: colors.ink },
  part: { padding: space.lg, gap: space.xs },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  editor: { height: 320, paddingVertical: space.md, textAlignVertical: 'top' },
});
