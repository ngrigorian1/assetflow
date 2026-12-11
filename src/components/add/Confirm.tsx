// "One quick check on what we read", then save.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { getLocationManager, saveEquipment } from '@/data/addEquipment';
import type { Location } from '@/data/locations';
import type { EquipmentRead, UpkeepJob } from '@/integrations/types';
import { AUTH_ERRORS } from '@/logic/auth';
import { nameplateHint, slotCaption, type Slots } from '@/logic/capture';
import { today } from '@/logic/today';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, type } from '@/theme/tokens';

import { DetailsTable } from './DetailsTable';
import { Thumb } from './Thumb';
import { UpkeepCard } from './UpkeepCard';

export type ReadResult = { draft: EquipmentRead; jobs: UpkeepJob[]; failed: boolean };

type Props = {
  slots: Slots;
  result: ReadResult;
  onChange: (result: ReadResult) => void;
  locationId: string;
  /** Given only when the admin is looking at all locations, so they choose one here. */
  choices?: Location[];
  onLocation: (id: string) => void;
  onRetake: () => void;
  onSaved: (id: string) => void;
};

export function Confirm({
  slots,
  result,
  onChange,
  locationId,
  choices,
  onLocation,
  onRetake,
  onSaved,
}: Props) {
  const profile = useProfile();
  const client = useQueryClient();
  const [upkeepOn, setUpkeepOn] = useState(true);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const manager = useQuery({
    queryKey: ['manager', profile.id, locationId],
    queryFn: () => getLocationManager(locationId),
  });
  const { draft, jobs, failed } = result;
  const location = choices?.find((l) => l.id === locationId);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const id = await saveEquipment({
        orgId: profile.orgId,
        locationId,
        draft,
        items: slots.filter((s) => s !== null),
        jobs: upkeepOn ? jobs : [],
        today: today().toISOString().slice(0, 10),
      });
      await client.invalidateQueries();
      onSaved(id);
    } catch {
      setError(AUTH_ERRORS.offline);
      setSaving(false);
    }
  }

  return (
    <Screen header={<Header title="Add equipment" onBack={onRetake} />}>
      <View style={styles.thumbs}>
        {slots.map((item, index) =>
          item ? (
            <View key={index} style={styles.thumb}>
              <Thumb item={item} />
              <Text style={styles.caption}>{slotCaption(index, item)}</Text>
            </View>
          ) : null,
        )}
      </View>

      <View style={styles.question}>
        {failed ? (
          <Text accessibilityRole="header" style={styles.ask}>
            {"We couldn't read this. Type it in."}
          </Text>
        ) : (
          <>
            <Text style={styles.banner}>One quick check on what we read</Text>
            <Text accessibilityRole="header" style={styles.ask}>
              Is this the {draft.name}?
            </Text>
          </>
        )}
        {!failed && nameplateHint(draft) ? (
          <Text style={styles.hint}>{nameplateHint(draft)}</Text>
        ) : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label="Yes, save it" onPress={save} disabled={saving || !draft.name} />
        <Button label="No, retake" variant="secondary" onPress={onRetake} disabled={saving} />
      </View>

      {choices ? (
        <Card>
          <Row title="Location" sub={location?.name} onPress={() => setPicking(true)} />
        </Card>
      ) : null}

      <UpkeepCard
        on={upkeepOn}
        onToggle={setUpkeepOn}
        jobs={jobs}
        onChange={(next) => onChange({ ...result, jobs: next })}
        managerName={manager.data?.name ?? null}
      />

      <DetailsTable draft={draft} onChange={(next) => onChange({ ...result, draft: next })} />

      <BottomSheet visible={picking} onClose={() => setPicking(false)}>
        <View>
          {choices?.map((choice, index) => (
            <Row
              key={choice.id}
              title={choice.name}
              sub={choice.address}
              onPress={() => {
                onLocation(choice.id);
                setPicking(false);
              }}
              divided={index > 0}
            />
          ))}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  thumbs: { flexDirection: 'row', gap: space.sm },
  thumb: { width: 80, alignItems: 'center', gap: space.xs },
  caption: { ...type.small, color: colors.slate600, textAlign: 'center' },
  question: {
    backgroundColor: colors.mint50,
    borderColor: colors.mint200,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.sm,
  },
  banner: { ...type.small, color: colors.tealDeep },
  ask: { ...type.title, color: colors.ink },
  hint: { ...type.small, color: colors.slate600 },
});
