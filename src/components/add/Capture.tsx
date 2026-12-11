// Step 1 takes the first photo; step 2 adds up to three more.
import { Camera, FileText, Images } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { CameraError, chooseFile, choosePhotos, PICKER_ERRORS, takePhoto } from '@/device/pickers';
import {
  addAnotherLabel,
  addToSlots,
  canRead,
  filled,
  firstEmpty,
  removeFromSlots,
  slotCaption,
  type Context,
  type Slots,
} from '@/logic/capture';
import { colors, radius, space, target, type } from '@/theme/tokens';

import { Thumb } from './Thumb';

type Props = {
  step: 1 | 2;
  slots: Slots;
  onChange: (slots: Slots, step: 1 | 2) => void;
  onBack: () => void;
  onCancel: () => void;
  onRead: () => void;
};

/** iOS cannot open a picker while the sheet is still sliding away. */
const SHEET_CLOSE_MS = 450;

export function Capture({ step, slots, onChange, onBack, onCancel, onRead }: Props) {
  /** Which box the open sheet is filling. */
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(index: number, source: () => Promise<Context[]>) {
    setError(null);
    try {
      const items = await source();
      if (items.length === 0) return;
      // On step 1 a new pick replaces the first photo.
      const base = step === 1 ? slots.map((s, i) => (i === 0 ? null : s)) : slots;
      onChange(addToSlots(base, index, items), 2);
    } catch (e) {
      setError(e instanceof CameraError ? e.message : PICKER_ERRORS.failed);
    }
  }

  function fromSheet(source: (room: number) => Promise<Context[]>) {
    const index = sheetFor ?? 0;
    const room = step === 1 ? slots.length : slots.length - filled(slots).length;
    setSheetFor(null);
    setTimeout(() => void pick(index, () => source(Math.max(1, room))), SHEET_CLOSE_MS);
  }

  const full = firstEmpty(slots) === -1;

  return (
    <Screen
      header={<Header title="" onBack={onBack} />}
      footer={
        step === 2 ? (
          <>
            <Button label="Read and continue" onPress={onRead} disabled={!canRead(slots)} />
            <Button label="Cancel" variant="secondary" onPress={onCancel} />
          </>
        ) : undefined
      }
    >
      <View style={styles.intro}>
        <Text style={styles.step}>Add equipment · Step {step} of 2</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {step === 1 ? 'Photograph anything about it' : 'Add more context'}
        </Text>
        <Text style={styles.help}>
          {step === 1
            ? 'A label, receipt, invoice, error message or a text from your technician all work. We read what we can.'
            : 'Optional. Add up to 3 more photos or files. You can always add more later.'}
        </Text>
      </View>

      {error ? <ErrorText>{error}</ErrorText> : null}

      {step === 1 ? (
        <>
          <View style={styles.frame}>
            <Camera size={40} color={colors.slate400} />
            <Text style={styles.frameText}>Fit it inside the frame</Text>
          </View>
          <Pressable onPress={() => setSheetFor(0)} accessibilityRole="button" style={styles.link}>
            <Text style={styles.linkText}>Choose from photos or files</Text>
          </Pressable>
          <Pressable
            onPress={() => void pick(0, takePhoto)}
            accessibilityRole="button"
            accessibilityLabel="Take photo"
            style={styles.shutter}
          >
            <View style={styles.shutterInner} />
          </Pressable>
        </>
      ) : (
        <>
          <View style={styles.slots}>
            {slots.map((item, index) => {
              const caption = slotCaption(index, item);
              return (
                <Pressable
                  key={index}
                  onPress={() => {
                    if (!item) setSheetFor(index);
                    else if (index > 0) onChange(removeFromSlots(slots, index), 2);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={item && index > 0 ? `${caption}. Remove` : caption}
                  style={styles.slot}
                >
                  {item ? (
                    <Thumb item={item} />
                  ) : (
                    <View style={styles.emptySlot}>
                      <Text style={styles.plus}>Add</Text>
                    </View>
                  )}
                  <Text style={styles.caption}>{caption}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button
            label={addAnotherLabel(slots)}
            variant="secondary"
            disabled={full}
            onPress={() => setSheetFor(firstEmpty(slots))}
          />
          <Text style={styles.hint}>
            Tap a box to add a photo or a file. Tap an added one to remove it. Good extras: the
            serial number, a receipt, an error message on the display, a text from your technician,
            or a PDF that covers several machines.
          </Text>
        </>
      )}

      <BottomSheet visible={sheetFor !== null} onClose={() => setSheetFor(null)}>
        <View>
          {step === 2 ? (
            <Row
              title="Take a photo"
              sub="Opens your camera"
              left={<Camera size={22} color={colors.navy} />}
              onPress={() => fromSheet(takePhoto)}
            />
          ) : null}
          <Row
            title="Choose from your photos"
            sub="Your photo library"
            left={<Images size={22} color={colors.navy} />}
            onPress={() => fromSheet(choosePhotos)}
            divided={step === 2}
          />
          <Row
            title="Choose a file"
            sub="A PDF or document"
            left={<FileText size={22} color={colors.navy} />}
            onPress={() => fromSheet(chooseFile)}
            divided
          />
        </View>
        <Button label="Cancel" variant="secondary" onPress={() => setSheetFor(null)} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: space.xs },
  step: { ...type.small, color: colors.slate500 },
  title: { ...type.display, color: colors.ink },
  help: { ...type.body, color: colors.slate600 },
  frame: {
    height: 260,
    borderRadius: radius.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.slate400,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
  frameText: { ...type.small, color: colors.slate500 },
  link: { minHeight: target.min, alignSelf: 'center', justifyContent: 'center' },
  linkText: { ...type.body, color: colors.tealDark },
  shutter: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.ink },
  slots: { flexDirection: 'row', gap: space.sm },
  slot: { flex: 1, alignItems: 'center', gap: space.xs },
  emptySlot: {
    alignSelf: 'stretch',
    height: 80,
    borderRadius: radius.chip,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.slate400,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { ...type.small, color: colors.tealDark },
  caption: { ...type.small, color: colors.slate600, textAlign: 'center' },
  hint: { ...type.small, color: colors.slate500 },
});
