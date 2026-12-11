// One toast at a time, shown over whatever screen is open.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Toast } from '@/components/Toast';
import { space } from '@/theme/tokens';

export type ToastMessage = {
  title: string;
  sub?: string;
  onPress?: () => void;
  onUndo?: () => void;
};

const ToastContext = createContext<((message: ToastMessage) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastMessage | null>(null);
  const insets = useSafeAreaInsets();
  const show = useCallback((next: ToastMessage) => setMessage(next), []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [message]);

  const close = (then?: () => void) =>
    then
      ? () => {
          setMessage(null);
          then();
        }
      : undefined;

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        // Sits above the tab bar and bottom buttons.
        <View style={[styles.holder, { bottom: insets.bottom + 88 }]} pointerEvents="box-none">
          <Toast
            title={message.title}
            sub={message.sub}
            onPress={close(message.onPress)}
            onUndo={close(message.onUndo)}
          />
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside ToastProvider');
  return show;
}

const styles = StyleSheet.create({
  holder: { position: 'absolute', left: space.lg, right: space.lg },
});
