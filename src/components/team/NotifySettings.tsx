import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Toggle } from '@/components/Toggle';
import {
  DEFAULT_PREFS,
  loadPrefs,
  NOTIFY_OPTIONS,
  savePrefs,
  type NotifyPrefs,
} from '@/data/preferences';
import { useProfile } from '@/session/SessionProvider';
import { colors, space, target, type } from '@/theme/tokens';

export function NotifySettings() {
  const { id } = useProfile();
  const [prefs, setPrefs] = useState<NotifyPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    loadPrefs(id)
      .then(setPrefs)
      .catch(() => {});
  }, [id]);

  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Tell me when
      </Text>
      <Card>
        {NOTIFY_OPTIONS.map((option, index) => (
          <View key={option.key} style={[styles.row, index > 0 ? styles.divided : null]}>
            <Text style={styles.label}>{option.label}</Text>
            <Toggle
              label={option.label}
              value={prefs[option.key]}
              onChange={(value) => {
                const next = { ...prefs, [option.key]: value };
                setPrefs(next);
                savePrefs(id, next).catch(() => {});
              }}
            />
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.body, color: colors.ink, paddingHorizontal: space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.row,
    paddingHorizontal: space.lg,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  label: { ...type.body, color: colors.ink, flex: 1 },
});
