import { Header } from '@/components/Header';
import { ScopedList } from '@/components/ScopedList';
import { Screen } from '@/components/Screen';
import { listEquipment } from '@/data/lists';
import { useLocationScope } from '@/state/LocationScope';

/** A plain list for now. Categories, statuses and detail arrive in M4. */
export default function Equipment() {
  const { title } = useLocationScope();
  return (
    <Screen inTabs header={<Header title="Equipment" subtitle={title} />}>
      <ScopedList
        name="equipment"
        load={listEquipment}
        empty={(location) => (location ? `No equipment at ${location} yet` : 'No equipment yet')}
      />
    </Screen>
  );
}
