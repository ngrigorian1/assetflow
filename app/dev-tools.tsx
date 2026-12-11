import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { canUseDevTools } from '@/logic/devTools';
import { useProfile } from '@/session/SessionProvider';

const ACTIONS = [
  { label: 'Simulate reply', arrives: 'Arrives in M8.' },
  { label: 'Simulate invoice email', arrives: 'Arrives in M9.' },
  { label: 'Reset demo data', arrives: 'Arrives in M14.' },
];

export default function DevTools() {
  const router = useRouter();
  const { role } = useProfile();
  const [note, setNote] = useState<{ title: string; sub: string } | null>(null);

  if (!canUseDevTools(process.env.EXPO_PUBLIC_DEMO, role)) return <Redirect href="/" />;

  return (
    <Screen
      header={
        <Header
          title="Dev tools"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
      footer={note ? <Toast {...note} onPress={() => setNote(null)} /> : undefined}
    >
      {ACTIONS.map((action) => (
        <Button
          key={action.label}
          label={action.label}
          variant="secondary"
          onPress={() => setNote({ title: 'Not connected yet', sub: action.arrives })}
        />
      ))}
    </Screen>
  );
}
