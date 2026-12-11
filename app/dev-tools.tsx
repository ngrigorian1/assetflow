import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { canUseDevTools } from '@/logic/devTools';

const ACTIONS = [
  { label: 'Simulate reply', arrives: 'Connected in M8.' },
  { label: 'Simulate invoice email', arrives: 'Connected in M9.' },
  { label: 'Reset demo data', arrives: 'Connected in M1.' },
];

export default function DevTools() {
  const router = useRouter();
  const [note, setNote] = useState<{ title: string; sub: string } | null>(null);

  // M2 takes the role from the session.
  if (!canUseDevTools(process.env.EXPO_PUBLIC_DEMO, 'admin')) return <Redirect href="/" />;

  return (
    <Screen
      header={<Header title="Dev tools" onBack={() => router.back()} />}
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
