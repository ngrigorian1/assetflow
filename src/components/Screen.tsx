import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

type Props = {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** Inside the tabs, the tab bar already handles the space at the bottom. */
  inTabs?: boolean;
};

/** Page frame: fixed header, scrolling content, fixed footer. */
export function Screen({ header, footer, children, inTabs }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={inTabs ? ['top', 'left', 'right'] : undefined}>
      {header}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.slate50 },
  content: { flexGrow: 1, padding: space.lg, gap: space.md },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
});
