// Adding a machine: capture (`Capture_Equipment`), reading, then confirm (`Add_Equipment`).
// One screen holds all three, so "No, retake" keeps the photos.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Capture } from '@/components/add/Capture';
import { Confirm, type ReadResult } from '@/components/add/Confirm';
import { Reading } from '@/components/add/Reading';
import { integrations, READ_STAGES, type ReadProgress } from '@/integrations';
import { canRead, emptySlots, filled } from '@/logic/capture';
import { EMPTY_READ } from '@/logic/equipmentDraft';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';

export default function AddEquipment() {
  const router = useRouter();
  const profile = useProfile();
  const { locations, selected } = useLocationScope();
  const [step, setStep] = useState<1 | 2>(1);
  const [slots, setSlots] = useState(emptySlots);
  const [progress, setProgress] = useState<ReadProgress | null>(null);
  const [result, setResult] = useState<ReadResult | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  const fixed = profile.role === 'logger' ? profile.locationId : (selected?.id ?? null);
  const locationId = fixed ?? chosen ?? locations[0]?.id ?? null;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/equipment'));

  async function read() {
    if (!canRead(slots)) return;
    setProgress({ percent: 0, stage: READ_STAGES[0] });
    let next: ReadResult;
    try {
      const files = filled(slots).map((item) => ({ path: item.uri, mimeType: item.mimeType }));
      const [draft] = await integrations.readEquipmentPhotos(files, setProgress);
      if (!draft) throw new Error('Nothing was read.');
      // No jobs is fine: the machine can still be saved.
      const jobs = await integrations.proposeUpkeep(draft).catch(() => []);
      next = { draft, jobs, failed: false };
    } catch {
      next = { draft: EMPTY_READ, jobs: [], failed: true };
    }
    setResult(next);
    setProgress(null);
  }

  if (progress) return <Reading count={filled(slots).length} progress={progress} />;

  if (result && locationId) {
    return (
      <Confirm
        slots={slots}
        result={result}
        onChange={setResult}
        locationId={locationId}
        choices={fixed ? undefined : locations}
        onLocation={setChosen}
        onRetake={() => setResult(null)}
        onSaved={(id) => {
          // Open the new machine on top of the list, so Back lands on the list.
          router.dismissTo('/equipment');
          router.push(`/equipment/${id}`);
        }}
      />
    );
  }

  return (
    <Capture
      step={step}
      slots={slots}
      onChange={(next, nextStep) => {
        setSlots(next);
        setStep(nextStep);
      }}
      onBack={() => (step === 2 ? setStep(1) : leave())}
      onCancel={leave}
      onRead={() => void read()}
    />
  );
}
