// The one optional photo on a report.
import { Camera, Check, Images } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { Row } from '@/components/Row';
import { CameraError, choosePhotos, PICKER_ERRORS, takePhoto } from '@/device/pickers';
import type { Context } from '@/logic/capture';
import { colors, radius, space, target, type } from '@/theme/tokens';

type Props = { photo: Context | null; onChange: (photo: Context | null) => void };

/** iOS cannot open a picker while the sheet is still sliding away. */
const SHEET_CLOSE_MS = 450;

export function PhotoBox({ photo, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(source: () => Promise<Context[]>) {
    setOpen(false);
    setError(null);
    setTimeout(async () => {
      try {
        const [item] = await source();
        if (item) onChange(item);
      } catch (e) {
        setError(e instanceof CameraError ? e.message : PICKER_ERRORS.failed);
      }
    }, SHEET_CLOSE_MS);
  }

  return (
    <>
      <Pressable
        onPress={() => (photo ? onChange(null) : setOpen(true))}
        accessibilityRole="button"
        style={[styles.box, photo ? styles.added : null]}
      >
        {photo ? (
          <Check size={20} color={colors.tealDark} />
        ) : (
          <Camera size={20} color={colors.tealDark} />
        )}
        <Text style={styles.text}>{photo ? 'Photo added. Tap to remove' : 'Add a photo'}</Text>
      </Pressable>
      {error ? <ErrorText>{error}</ErrorText> : null}

      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <View>
          <Row
            title="Take a photo"
            sub="Opens your camera"
            left={<Camera size={22} color={colors.navy} />}
            onPress={() => pick(takePhoto)}
          />
          <Row
            title="Choose from your photos"
            sub="Your photo library"
            left={<Images size={22} color={colors.navy} />}
            onPress={() => pick(() => choosePhotos(1))}
            divided
          />
        </View>
        <Button label="Cancel" variant="secondary" onPress={() => setOpen(false)} />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: target.row,
    borderRadius: radius.row,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.slate400,
    backgroundColor: colors.white,
  },
  added: { borderStyle: 'solid', borderColor: colors.mint200, backgroundColor: colors.mint50 },
  text: { ...type.body, color: colors.tealDark },
});
