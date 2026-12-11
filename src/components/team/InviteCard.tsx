import * as Clipboard from 'expo-clipboard';
import { Check, Copy } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { createAccessCode } from '@/data/team';
import { codeLine } from '@/logic/accessCode';
import { AUTH_ERRORS } from '@/logic/auth';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { useToast } from '@/state/ToastProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

/** "Add a teammate": pick a location, get a single-use code. */
export function InviteCard() {
  const profile = useProfile();
  const { locations, selected } = useLocationScope();
  const toast = useToast();
  const [picked, setPicked] = useState<string | null>(null);
  const [created, setCreated] = useState<{ locationId: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // The code that was last copied, so the icon can show a tick for it.
  const [copied, setCopied] = useState<string | null>(null);
  const location = locations.find((l) => l.id === (picked ?? selected?.id)) ?? locations[0] ?? null;

  async function copy(code: string) {
    await Clipboard.setStringAsync(code);
    setCopied(code);
  }

  async function create() {
    if (!location || busy) return;
    setBusy(true);
    try {
      const code = await createAccessCode(profile.orgId, location.id, profile.id);
      setCreated({ locationId: location.id, code });
    } catch {
      toast({ title: AUTH_ERRORS.offline });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          Add a teammate
        </Text>
        <Text style={styles.body}>
          Pick their location, then give them the code. They use it to create their own account.
        </Text>
        <View style={styles.chips}>
          {locations.map((l) => {
            const on = l.id === location?.id;
            return (
              <Pressable
                key={l.id}
                onPress={() => {
                  setPicked(l.id);
                  // A code belongs to one location, so changing it hides the code.
                  if (l.id !== created?.locationId) setCreated(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, on ? styles.chipOn : null]}
              >
                <Text style={[styles.chipText, on ? styles.chipTextOn : null]}>{l.name}</Text>
              </Pressable>
            );
          })}
        </View>
        {created && location && created.locationId === location.id ? (
          <View style={styles.codeBox}>
            <View style={styles.codeRow}>
              <Text selectable style={styles.code}>
                {created.code}
              </Text>
              <Pressable
                onPress={() => copy(created.code)}
                accessibilityRole="button"
                accessibilityLabel={copied === created.code ? 'Code copied' : 'Copy code'}
                style={styles.copy}
              >
                {copied === created.code ? (
                  <Check size={24} color={colors.teal} />
                ) : (
                  <Copy size={24} color={colors.slate50} />
                )}
              </Pressable>
            </View>
            <Text style={styles.codeSub}>{codeLine(location.name)}</Text>
            <Text style={styles.codeSub}>{location.address}</Text>
          </View>
        ) : (
          <Button label="Create access code" onPress={create} disabled={!location || busy} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { padding: space.lg, gap: space.md },
  heading: { ...type.subtitle, color: colors.ink },
  body: { ...type.body, color: colors.slate700 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: target.min,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.slate400,
    backgroundColor: colors.white,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { ...type.body, color: colors.ink },
  chipTextOn: { color: colors.slate50 },
  codeBox: {
    backgroundColor: colors.ink,
    borderRadius: radius.row,
    padding: space.lg,
    gap: space.xs,
  },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  copy: {
    width: target.min,
    height: target.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  code: { ...type.display, fontSize: 32, lineHeight: 40, color: colors.slate50, letterSpacing: 2 },
  codeSub: { ...type.small, color: colors.slate300 },
});
