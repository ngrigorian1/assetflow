// "Keep it from breaking": only the jobs your own team can do are listed and editable.
import { Picker } from '@react-native-picker/picker';
import { Calendar } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Toggle } from '@/components/Toggle';
import { FREQUENCIES, type Frequency, type UpkeepJob } from '@/integrations/types';
import { splitUpkeep, technicianNote, upkeepSubtitle } from '@/logic/upkeep';
import { colors, space, target, type } from '@/theme/tokens';

type Props = {
  on: boolean;
  onToggle: (on: boolean) => void;
  jobs: UpkeepJob[];
  onChange: (jobs: UpkeepJob[]) => void;
  managerName: string | null;
};

export function UpkeepCard({ on, onToggle, jobs, onChange, managerName }: Props) {
  const [listOpen, setListOpen] = useState(false);
  const [openJob, setOpenJob] = useState<string | null>(null);
  const { manager, technician } = splitUpkeep(jobs);
  const note = technicianNote(technician.length);

  const setFrequency = (title: string, frequency: Frequency) =>
    onChange(jobs.map((job) => (job.title === title ? { ...job, frequency } : job)));

  return (
    <Card>
      <View style={styles.top}>
        <Calendar size={22} color={colors.tealDark} />
        <View style={styles.text}>
          <Text style={styles.title}>Keep it from breaking</Text>
          <Text style={styles.sub}>
            {upkeepSubtitle({
              on,
              managerCount: manager.length,
              technicianCount: technician.length,
              managerName,
            })}
          </Text>
        </View>
        <Toggle label="Upkeep reminders" value={on} onChange={onToggle} />
      </View>
      {on && manager.length > 0 ? (
        <Pressable
          onPress={() => setListOpen(!listOpen)}
          accessibilityRole="button"
          style={styles.link}
        >
          <Text style={styles.linkText}>
            {listOpen ? 'Hide the jobs' : 'See and edit the jobs'}
          </Text>
        </Pressable>
      ) : null}
      {on && listOpen
        ? manager.map((job) => {
            const line = [job.frequency, managerName].filter(Boolean).join(' · ');
            return (
              <View key={job.title} style={styles.job}>
                <Pressable
                  onPress={() => setOpenJob(openJob === job.title ? null : job.title)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: openJob === job.title }}
                  style={styles.jobRow}
                >
                  <Text style={styles.jobTitle}>{job.title}</Text>
                  <Text style={styles.sub}>{line}</Text>
                </Pressable>
                {openJob === job.title ? (
                  <View style={styles.panel}>
                    <Text accessibilityRole="header" style={styles.jobTitle}>
                      {job.title}
                    </Text>
                    <Text style={styles.sub}>How often</Text>
                    <Picker
                      accessibilityLabel="How often"
                      selectedValue={job.frequency}
                      onValueChange={(value) => setFrequency(job.title, value as Frequency)}
                      itemStyle={styles.pickerItem}
                    >
                      {FREQUENCIES.map((f) => (
                        <Picker.Item key={f} label={f} value={f} />
                      ))}
                    </Picker>
                    <Pressable
                      onPress={() => {
                        setOpenJob(null);
                        onChange(jobs.filter((j) => j.title !== job.title));
                      }}
                      accessibilityRole="button"
                      style={styles.remove}
                    >
                      <Text style={styles.removeText}>Remove this job</Text>
                    </Pressable>
                    <Button label="Done" variant="secondary" onPress={() => setOpenJob(null)} />
                  </View>
                ) : null}
              </View>
            );
          })
        : null}
      {on && note ? <Text style={styles.technician}>{note}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  link: { minHeight: target.min, justifyContent: 'center', paddingHorizontal: space.lg },
  linkText: { ...type.body, color: colors.tealDark },
  job: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  jobRow: {
    minHeight: target.rowWithSub,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  jobTitle: { ...type.body, color: colors.ink },
  panel: { backgroundColor: colors.slate100, padding: space.lg, gap: space.sm },
  pickerItem: { ...type.body, color: colors.ink, height: 140 },
  remove: { minHeight: target.min, justifyContent: 'center' },
  removeText: { ...type.small, color: colors.red700 },
  technician: {
    ...type.small,
    color: colors.amber800,
    backgroundColor: colors.amber50,
    padding: space.lg,
  },
});
