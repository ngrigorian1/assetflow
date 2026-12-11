// A list limited to the chosen location, with loading, error and empty states.
import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import type { ListRow } from '@/data/lists';
import { AUTH_ERRORS } from '@/logic/auth';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, type } from '@/theme/tokens';

import { Button } from './Button';
import { Card } from './Card';
import { Row } from './Row';

type Props = {
  name: string;
  load: (scope: string[] | null) => Promise<ListRow[]>;
  /** Shown when there is nothing. Gets the location name, or null for all locations. */
  empty: (locationName: string | null) => string;
};

export function ScopedList({ name, load, empty }: Props) {
  const { id: userId } = useProfile();
  const { scope, selected } = useLocationScope();
  const query = useQuery({
    queryKey: [name, userId, scope],
    queryFn: () => load(scope),
  });

  if (query.isPending) return <ActivityIndicator color={colors.tealDark} />;
  if (query.isError) {
    return (
      <>
        <Text style={styles.message}>{AUTH_ERRORS.offline}</Text>
        <Button label="Try again" variant="secondary" onPress={() => query.refetch()} />
      </>
    );
  }
  if (!query.data.length) {
    return <Text style={styles.message}>{empty(selected?.name ?? null)}</Text>;
  }

  return (
    <Card>
      {query.data.map((row, index) => {
        // With every location on screen, each row says where it is.
        const where = scope ? undefined : row.locationName;
        return (
          <Row
            key={row.id}
            title={row.title}
            sub={[row.detail, where].filter(Boolean).join(' · ') || undefined}
            divided={index > 0}
          />
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({ message: { ...type.body, color: colors.slate600 } });
