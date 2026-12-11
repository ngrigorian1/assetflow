// Loading and "couldn't connect" for anything fetched from the server.
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { AUTH_ERRORS } from '@/logic/auth';
import { colors, type } from '@/theme/tokens';

import { Button } from './Button';

type Props<T> = { query: UseQueryResult<T>; children: (data: T) => ReactNode };

export function QueryState<T>({ query, children }: Props<T>) {
  if (query.isPending) return <ActivityIndicator color={colors.tealDark} />;
  if (query.isError) {
    return (
      <>
        <Text style={styles.message}>{AUTH_ERRORS.offline}</Text>
        <Button label="Try again" variant="secondary" onPress={() => query.refetch()} />
      </>
    );
  }
  return <>{children(query.data)}</>;
}

const styles = StyleSheet.create({ message: { ...type.body, color: colors.slate600 } });
