import { useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { invoiceArrives } from '@/components/invoice/arrival';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { simulateNextReply } from '@/data/replies';
import { canUseDevTools } from '@/logic/devTools';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';

const ACTIONS = [{ label: 'Reset demo data', arrives: 'Arrives in M14.' }];

export default function DevTools() {
  const router = useRouter();
  const client = useQueryClient();
  const { role, id: userId } = useProfile();
  const toast = useToast();
  const [note, setNote] = useState<{ title: string; sub: string } | null>(null);

  if (!canUseDevTools(process.env.EXPO_PUBLIC_DEMO, role)) return <Redirect href="/" />;

  async function simulateReply() {
    try {
      const arrived = await simulateNextReply();
      void client.invalidateQueries();
      setNote(
        arrived ?? {
          title: 'No reply to simulate',
          sub: 'Send a request to Coolpoint, Brightline or ProChill first.',
        },
      );
    } catch {
      setNote({ title: "Couldn't simulate a reply", sub: 'Try again.' });
    }
  }

  async function simulateInvoiceEmail() {
    try {
      const arrived = await invoiceArrives({
        userId,
        client,
        toast,
        open: (id) => router.push(`/invoice/${id}`),
      });
      setNote(
        arrived ?? {
          title: 'No invoice to simulate',
          sub: 'Approve a price on a repair first.',
        },
      );
    } catch {
      setNote({ title: "Couldn't simulate an invoice", sub: 'Try again.' });
    }
  }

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
      <Button label="Simulate reply" variant="secondary" onPress={simulateReply} />
      <Button label="Simulate invoice email" variant="secondary" onPress={simulateInvoiceEmail} />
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
