// "How was the visit?": optional, and only the team sees it (SPEC 6.9, 15.7).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { FaceIcon } from '@/components/FaceIcon';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { getReviewTarget, saveReview, skipReview, type ReviewDue } from '@/data/repairs';
import { AUTH_ERRORS } from '@/logic/auth';
import { shortDate } from '@/logic/dates';
import { FACES } from '@/logic/providers';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, radius, space, type } from '@/theme/tokens';

export default function VisitReview() {
  const back = useBack();
  const client = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [face, setFace] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ['review', profile.id, id],
    enabled: profile.role === 'admin',
    queryFn: () => getReviewTarget(id),
  });

  // Ratings are the admin's.
  if (profile.role !== 'admin') return null;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      void client.invalidateQueries();
      back();
    } catch {
      toast({ title: AUTH_ERRORS.offline });
      setBusy(false);
    }
  }

  function save(target: ReviewDue) {
    if (face === null) {
      toast({ title: 'Pick a face first', sub: 'One tap is enough. Notes are optional.' });
      return;
    }
    void run(async () => {
      await saveReview(profile.orgId, target, face, note);
      toast({ title: 'Review saved', sub: 'We will show it next time you pick a company' });
    });
  }

  const target = query.data;
  return (
    <Screen
      header={
        <Header
          title="How was the visit?"
          subtitle="Optional. Only your team sees this."
          onBack={back}
        />
      }
      footer={
        target ? (
          <>
            <Button label="Save review" disabled={busy} onPress={() => save(target)} />
            <Button
              label="Skip for now"
              variant="secondary"
              disabled={busy}
              onPress={() => void run(() => skipReview(target.requestId))}
            />
          </>
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(found) =>
          found ? (
            <>
              <View>
                <Text style={styles.company}>{found.company}</Text>
                <Text style={styles.note}>
                  {[
                    found.machineName,
                    found.locationName,
                    found.date ? shortDate(found.date) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="How did it go?"
                style={styles.faces}
              >
                {FACES.map((label, index) => (
                  <Pressable
                    key={label}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: face === index }}
                    onPress={() => setFace(index)}
                    style={[styles.face, face === index ? styles.chosen : null]}
                  >
                    <FaceIcon face={index} color={face === index ? colors.ink : colors.slate600} />
                  </Pressable>
                ))}
              </View>
              <Text style={styles.word}>{face === null ? 'Tap a face' : FACES[face]}</Text>
              <TextField
                label="Anything to remember? (optional)"
                placeholder="On time, fair price, explained everything"
                value={note}
                onChangeText={setNote}
              />
              <Text style={styles.note}>
                We show your rating next to this company the next time you ask for quotes.
              </Text>
            </>
          ) : null
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  company: { ...type.title, color: colors.ink },
  note: { ...type.small, color: colors.slate500 },
  faces: { flexDirection: 'row', gap: space.sm },
  face: {
    flex: 1,
    height: 64,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.slate300,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chosen: { backgroundColor: colors.teal, borderColor: colors.tealDark, borderWidth: 2 },
  word: { ...type.body, color: colors.ink, textAlign: 'center' },
});
