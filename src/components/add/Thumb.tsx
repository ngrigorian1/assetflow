import { Check } from 'lucide-react-native';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { Context } from '@/logic/capture';
import { colors, radius, type } from '@/theme/tokens';

/** A small preview of a photo or file, with a tick. */
export function Thumb({ item }: { item: Context }) {
  return (
    <View style={styles.box}>
      {item.mimeType.startsWith('image/') ? (
        <Image source={{ uri: item.uri }} style={styles.image} />
      ) : (
        <Text style={styles.file}>PDF</Text>
      )}
      <View style={styles.tick}>
        <Check size={12} color={colors.ink} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignSelf: 'stretch',
    height: 80,
    borderRadius: radius.chip,
    backgroundColor: colors.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { ...StyleSheet.absoluteFill, borderRadius: radius.chip },
  file: { ...type.small, color: colors.slate700 },
  tick: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
