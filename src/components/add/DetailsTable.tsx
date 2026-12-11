// What was read, every row editable.
import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { TextField } from '@/components/TextField';
import type { EquipmentRead } from '@/integrations/types';
import { longDate } from '@/logic/dates';
import {
  applyEdit,
  FIELDS,
  fieldText,
  needsCheck,
  warrantyEnd,
  warrantyNote,
  type FieldKey,
} from '@/logic/equipmentDraft';
import { colors, space, target, type } from '@/theme/tokens';

type Props = { draft: EquipmentRead; onChange: (draft: EquipmentRead) => void };

export function DetailsTable({ draft, onChange }: Props) {
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const [text, setText] = useState('');
  const warranty = warrantyEnd(draft);

  function done() {
    if (editing) onChange(applyEdit(draft, editing, text));
    setEditing(null);
  }

  return (
    <Card>
      {FIELDS.map(({ key, label }, index) => (
        <View key={key} style={index > 0 ? styles.divided : null}>
          {editing === key ? (
            <View style={styles.editor}>
              <TextField
                label={label}
                value={text}
                onChangeText={setText}
                onSubmitEditing={done}
                autoFocus
                autoCorrect={false}
              />
              <Button label="Done" variant="secondary" onPress={done} />
            </View>
          ) : (
            <Pressable
              onPress={() => {
                // Tapping another row keeps what was just typed.
                if (editing) onChange(applyEdit(draft, editing, text));
                setEditing(key);
                setText(fieldText(draft, key));
              }}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${label}`}
              style={styles.row}
            >
              <Text style={styles.label}>{label}</Text>
              <View style={styles.valueBox}>
                <Text style={styles.value}>{fieldText(draft, key)}</Text>
                {needsCheck(draft, key) ? <Text style={styles.check}>Check this</Text> : null}
              </View>
              <Pencil size={16} color={colors.slate400} />
            </Pressable>
          )}
        </View>
      ))}
      {warranty && draft.warrantyYears ? (
        <View style={[styles.row, styles.divided]}>
          <Text style={styles.label}>Warranty ends</Text>
          <View style={styles.valueBox}>
            <Text style={styles.value}>{longDate(warranty)}</Text>
            <Text style={styles.note}>{warrantyNote(draft.warrantyYears)}</Text>
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.row,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  editor: { padding: space.lg, gap: space.sm },
  label: { ...type.small, color: colors.slate500, width: 96 },
  valueBox: { flex: 1, alignItems: 'flex-end' },
  value: { ...type.body, color: colors.ink, textAlign: 'right' },
  check: { ...type.small, color: colors.amber800 },
  note: { ...type.small, color: colors.slate500, textAlign: 'right' },
});
