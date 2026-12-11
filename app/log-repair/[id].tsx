// Logging a paper invoice: photograph it (`Log_Repair`), check what was read
// (`Repair_Review`), or type it in (`Manual_Invoice`). SPEC 6.9.
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { useMachine } from '@/components/machine/useMachine';
import { DayField } from '@/components/request/DayField';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { logRepair } from '@/data/repairs';
import { CameraError, choosePhotos, PICKER_ERRORS, takePhoto } from '@/device/pickers';
import { integrations } from '@/integrations';
import type { InvoiceRead } from '@/integrations/types';
import { AUTH_ERRORS } from '@/logic/auth';
import type { Context } from '@/logic/capture';
import { repairTotal } from '@/logic/equipment';
import { addedLine, parseMoney, repairProblem } from '@/logic/invoice';
import { formatMoney } from '@/logic/money';
import { today } from '@/logic/today';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

type Step = 'photo' | 'reading' | 'review' | 'type';

type Form = {
  issue: string;
  company: string;
  date: string;
  cost: string;
  note: string;
};

const emptyForm = (): Form => ({
  issue: '',
  company: '',
  date: today().toISOString().slice(0, 10),
  cost: '',
  note: '',
});

const fromRead = (read: InvoiceRead): Form => ({
  issue: read.issue ?? '',
  company: read.company ?? '',
  date: read.date ?? emptyForm().date,
  cost: read.totalCents === null ? '' : String(read.totalCents / 100),
  note: read.warrantyNote ?? '',
});

const amountOf = (read: InvoiceRead | null, kind: 'parts' | 'labor') => {
  const lines = read?.lines.filter((l) => l.kind === kind) ?? [];
  return lines.length ? lines.reduce((sum, l) => sum + l.amountCents, 0) : null;
};

export default function LogRepair() {
  const back = useBack();
  const client = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const machine = useMachine(id).data;
  const [step, setStep] = useState<Step>('photo');
  const [photo, setPhoto] = useState<Context | null>(null);
  const [read, setRead] = useState<InvoiceRead | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (change: Partial<Form>) => {
    setError(null);
    setForm((f) => ({ ...f, ...change }));
  };

  async function pick(source: () => Promise<Context[]>) {
    setError(null);
    let picked: Context | undefined;
    try {
      [picked] = await source();
    } catch (e) {
      setError(e instanceof CameraError ? e.message : PICKER_ERRORS.failed);
      return;
    }
    if (!picked) return;
    setPhoto(picked);
    setStep('reading');
    try {
      const result = await integrations.readInvoice({
        path: picked.uri,
        mimeType: picked.mimeType,
      });
      setRead(result);
      setForm(fromRead(result));
      setStep('review');
    } catch {
      setError(PICKER_ERRORS.failed);
      setStep('photo');
    }
  }

  // The parts and labor split only holds while the total is still the one that was read.
  const total = parseMoney(form.cost);
  const split = read && total === read.totalCents;
  const parts = split ? amountOf(read, 'parts') : null;
  const labor = split ? amountOf(read, 'labor') : null;

  async function save() {
    const problem = repairProblem(form);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      await logRepair({
        orgId: profile.orgId,
        machineId: id,
        issue: form.issue.trim(),
        company: form.company,
        date: form.date,
        totalCents: total!,
        partsCents: parts,
        laborCents: labor,
        note: form.note,
        source: step === 'review' ? 'photo' : 'manual',
        photo,
      });
      void client.invalidateQueries();
      toast({ title: addedLine(total!, repairTotal(machine?.repairs ?? []) + total!) });
      back();
    } catch {
      setError(AUTH_ERRORS.offline);
      setBusy(false);
    }
  }

  if (step === 'photo' || step === 'reading') {
    return (
      <Screen
        header={
          <Header
            title="Log a repair"
            subtitle={machine?.name}
            onBack={step === 'photo' ? back : undefined}
          />
        }
      >
        {step === 'reading' ? (
          <View style={styles.reading}>
            <ActivityIndicator size="large" color={colors.tealDark} />
            <Text accessibilityRole="header" style={styles.title}>
              Reading the invoice
            </Text>
            <Text style={styles.help}>Finding the date, parts and total</Text>
          </View>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.title}>
              Photograph the invoice
            </Text>
            <Text style={styles.help}>
              {"Lay it flat. We'll fill in the issue, technician, cost and date."}
            </Text>
            <View style={styles.frame}>
              <Text style={styles.help}>Fit the whole page inside the frame</Text>
            </View>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Take a photo"
              onPress={() => void pick(takePhoto)}
              style={styles.shutter}
            >
              <Camera size={28} color={colors.ink} />
            </Pressable>
            <Button
              label="Choose a photo"
              variant="secondary"
              onPress={() => void pick(() => choosePhotos(1))}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setError(null);
                setStep('type');
              }}
              style={styles.link}
            >
              <Text style={styles.help}>
                {"Handwritten? We'll read it, or "}
                <Text style={styles.linkText}>type it in</Text>.
              </Text>
            </Pressable>
          </>
        )}
      </Screen>
    );
  }

  const reviewing = step === 'review';
  return (
    <Screen
      header={
        <Header
          title={reviewing ? 'Check the invoice' : 'Type the invoice'}
          subtitle={reviewing ? 'Read from your photo' : machine?.name}
          onBack={() => {
            setError(null);
            setStep('photo');
          }}
        />
      }
      footer={<Button label="Save repair" disabled={busy} onPress={() => void save()} />}
    >
      {reviewing ? null : (
        <Text style={styles.help}>
          For handwritten invoices. We keep the photo as a PDF with this repair.
        </Text>
      )}
      <TextField
        label={reviewing ? 'Issue' : 'What was fixed'}
        value={form.issue}
        onChangeText={(issue) => set({ issue })}
      />
      <TextField
        label={reviewing ? 'Technician' : 'Who did the work'}
        value={form.company}
        onChangeText={(company) => set({ company })}
      />
      <DayField label="Date" past value={form.date} onChange={(date) => set({ date })} />
      <TextField
        label="Cost"
        value={form.cost}
        keyboardType="decimal-pad"
        onChangeText={(cost) => set({ cost })}
      />
      {parts !== null && labor !== null ? (
        <Text
          style={styles.help}
        >{`Parts ${formatMoney(parts)}, labor ${formatMoney(labor)}`}</Text>
      ) : null}
      <TextField
        label={reviewing ? 'Warranty' : 'Parts, labor or warranty notes (optional)'}
        value={form.note}
        placeholder={reviewing ? 'None written on the invoice' : undefined}
        onChangeText={(note) => set({ note })}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title, color: colors.ink },
  help: { ...type.small, color: colors.slate600 },
  reading: { alignItems: 'center', gap: space.md, paddingTop: space.xl },
  frame: {
    height: 260,
    borderRadius: radius.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.slate400,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  shutter: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { minHeight: target.min, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: colors.tealDark, textDecorationLine: 'underline' },
});
