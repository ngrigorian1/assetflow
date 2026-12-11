import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { useMachine } from '@/components/machine/useMachine';
import { QueryState } from '@/components/QueryState';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { documentLine } from '@/logic/equipment';
import { formatMoney } from '@/logic/money';
import { colors, radius, space, type } from '@/theme/tokens';

export default function Documents() {
  const router = useRouter();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const query = useMachine(id);

  return (
    <Screen
      header={
        <Header
          title="Documents"
          subtitle={query.data?.name}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/equipment'))}
        />
      }
    >
      <QueryState query={query}>
        {(machine) =>
          machine && machine.documents.length > 0 ? (
            <Card>
              {machine.documents.map((doc, index) => (
                <View
                  key={doc.id}
                  style={
                    fresh && doc.id === machine.documents.find((d) => d.kind === 'invoice')?.id
                      ? styles.fresh
                      : null
                  }
                >
                  <Row
                    title={doc.title}
                    sub={documentLine(doc) || undefined}
                    left={
                      <View style={styles.tile}>
                        <FileText size={20} color={colors.navy} />
                      </View>
                    }
                    right={
                      doc.amountCents !== null ? (
                        <Text style={styles.amount}>{formatMoney(doc.amountCents)}</Text>
                      ) : null
                    }
                    divided={index > 0}
                  />
                </View>
              ))}
            </Card>
          ) : null
        }
      </QueryState>
      <Text style={styles.note}>
        Invoices that companies email to AssetFlow are attached here. Tap Log a repair on the
        machine to add a paper one.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fresh: { backgroundColor: colors.mint100 },
  tile: {
    width: 40,
    height: 40,
    borderRadius: radius.chip,
    backgroundColor: colors.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { ...type.small, color: colors.ink },
  note: { ...type.small, color: colors.slate500, paddingHorizontal: space.xs },
});
