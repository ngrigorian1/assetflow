import type { ComponentRef, Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius, space, target, type } from '@/theme/tokens';

export type TextFieldRef = ComponentRef<typeof TextInput>;

type Props = Omit<TextInputProps, 'ref'> & { label: string; ref?: Ref<TextFieldRef> };

export function TextField({ label, style, ...input }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.slate400}
        style={[styles.input, style]}
        {...input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  label: { ...type.small, color: colors.ink },
  input: {
    height: target.button,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderColor: colors.slate400,
    borderRadius: radius.chip,
    backgroundColor: colors.white,
    fontFamily: type.body.fontFamily,
    fontSize: type.body.fontSize,
    color: colors.ink,
  },
});
