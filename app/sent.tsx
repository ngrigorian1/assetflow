// "Sent": confirms something went out (SPEC 15.8). `kind=mgr` is a logger's report reaching
// the manager, `diff` and `price` are questions about an invoice, `replace` asks for the price
// of a new machine, and without a kind it is a question about a machine's coverage.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { getAdminName, getReport } from '@/data/reports';
import { doneCount, stepsCount, symptomText } from '@/logic/report';
import { colors, space, type } from '@/theme/tokens';

type Params = {
  kind?: string;
  report: string;
  company: string;
  question: string;
  attached: string;
  noun: string;
  /** The AssetFlow address it went out from. */
  from: string;
};

export default function Sent() {
  const params = useLocalSearchParams<Params>();
  if (params.kind === 'mgr') return <ToManager reportId={params.report} />;
  if (params.kind === 'diff' || params.kind === 'price') return <AboutInvoice {...params} />;
  if (params.kind === 'replace') return <Replacement {...params} />;
  return <ToCompany {...params} />;
}

function Replacement({ question, from }: Params) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/equipment'));
  return (
    <Screen
      header={<Header title="" onBack={back} />}
      footer={<Button label="Back to the verdict" onPress={back} />}
    >
      <Message
        title="Asked for replacement prices"
        line="They reply by email. You can compare a new machine against more repairs."
        rows={[
          ['Request', question],
          ['Sent from', from],
        ]}
      />
    </Screen>
  );
}

function AboutInvoice({ kind, company, question, attached }: Params) {
  const router = useRouter();
  const price = kind === 'price';
  const back = () => (!price && router.canGoBack() ? router.back() : router.dismissTo('/repairs'));
  return (
    <Screen
      header={<Header title="" onBack={back} />}
      footer={<Button label={price ? 'Back to Repairs' : 'Back to the invoice'} onPress={back} />}
    >
      <Message
        title={price ? `Sent to ${company}` : `Asked ${company} about the difference`}
        line={
          price
            ? "They'll reply by email. You'll see their answer in Repairs."
            : 'They reply by email. Their answer shows up on this invoice.'
        }
        rows={[
          ['Question', question],
          ['Attached', attached],
        ]}
      />
    </Screen>
  );
}

function ToCompany({ company, question, attached, noun }: Params) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/equipment'));
  return (
    <Screen
      header={<Header title="" onBack={back} />}
      footer={<Button label={`Back to the ${noun}`} onPress={back} />}
    >
      <Message
        title={`Sent to ${company}`}
        line={`They'll reply by email. Their answer will show up on the ${noun}'s page.`}
        rows={[
          ['Question', question],
          ['Attached', attached],
        ]}
      />
    </Screen>
  );
}

function ToManager({ reportId }: { reportId: string }) {
  const router = useRouter();
  const home = () => router.dismissTo('/');
  const query = useQuery({
    queryKey: ['sentReport', reportId],
    queryFn: async () => {
      const [report, admin] = await Promise.all([getReport(reportId), getAdminName()]);
      return { report, admin };
    },
  });
  return (
    <Screen
      header={<Header title="" onBack={home} />}
      footer={<Button label="Back to home" onPress={home} />}
    >
      <QueryState query={query}>
        {({ report, admin }) => {
          if (!report) return null;
          // "Dana R." is called Dana.
          const first = admin?.split(' ')[0] ?? 'Your manager';
          const symptom = symptomText(report.symptom, report.detail);
          return (
            <Message
              title="Your manager has been told"
              line={`${first} will see it right away and choose a repair person. You can follow along on the Repairs tab.`}
              rows={[
                ['Problem', `${report.machine.name}: ${symptom.toLowerCase()}`],
                ['Steps you completed', stepsCount(doneCount(report.steps))],
              ]}
            />
          );
        }}
      </QueryState>
    </Screen>
  );
}

function Message({ title, line, rows }: { title: string; line: string; rows: string[][] }) {
  return (
    <>
      <View style={styles.tick}>
        <Check size={32} color={colors.ink} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.line}>{line}</Text>
      <Card>
        {rows.map(([label, value], index) => (
          <View key={label} style={[styles.row, index > 0 ? styles.divided : null]}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  tick: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...type.display, color: colors.ink },
  line: { ...type.body, color: colors.slate700 },
  row: { padding: space.lg, gap: space.xs },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  label: { ...type.small, color: colors.slate500 },
  value: { ...type.body, color: colors.ink },
});
