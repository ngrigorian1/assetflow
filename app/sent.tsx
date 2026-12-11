// "Sent": confirms an email went to a company. Other kinds arrive with later milestones.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { colors, space, type } from '@/theme/tokens';

export default function Sent() {
  const router = useRouter();
  const { company, question, attached, noun } = useLocalSearchParams<{
    company: string;
    question: string;
    attached: string;
    noun: string;
  }>();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/equipment'));

  return (
    <Screen
      header={<Header title="" onBack={back} />}
      footer={<Button label={`Back to the ${noun}`} onPress={back} />}
    >
      <View style={styles.tick}>
        <Check size={32} color={colors.ink} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Sent to {company}
      </Text>
      <Text style={styles.line}>
        {`They'll reply by email. Their answer will show up on the ${noun}'s page.`}
      </Text>
      <Card>
        <View style={styles.row}>
          <Text style={styles.label}>Question</Text>
          <Text style={styles.value}>{question}</Text>
        </View>
        <View style={[styles.row, styles.divided]}>
          <Text style={styles.label}>Attached</Text>
          <Text style={styles.value}>{attached}</Text>
        </View>
      </Card>
    </Screen>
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
