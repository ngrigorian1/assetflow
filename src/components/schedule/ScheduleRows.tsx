// A card of Schedule rows (SPEC 7.2): tile, job, date, and the "More options" line.
import { Calendar, MoreVertical } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import {
  canMarkDone,
  dueLabel,
  rowDetail,
  statusText,
  visitDetail,
  visitTitle,
  type Occurrence,
  type ScheduleItem,
} from '@/logic/upkeep';
import { colors, radius, space, target, type } from '@/theme/tokens';

import type { ScheduleState } from './useSchedule';

const CalendarTile = () => (
  <View style={[styles.tile, styles.calendar]}>
    <Calendar size={20} color={colors.navy} />
  </View>
);

function Tile({ occurrence, schedule }: { occurrence: Occurrence; schedule: ScheduleState }) {
  if (occurrence.flagged) {
    return (
      <View accessible accessibilityLabel="Needs a technician" style={[styles.tile, styles.alert]}>
        <Text style={styles.bang}>!</Text>
      </View>
    );
  }
  if (!canMarkDone(occurrence, schedule.user, schedule.now)) return <CalendarTile />;
  return (
    <Pressable
      onPress={() => schedule.markDone(occurrence)}
      accessibilityRole="button"
      accessibilityLabel="Mark done"
      accessibilityHint={occurrence.task.title}
      style={styles.touch}
    >
      <View style={styles.circle} />
    </Pressable>
  );
}

function Option({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.option}>
      <Text style={styles.optionText}>{label}</Text>
    </Pressable>
  );
}

function Line(props: {
  left: ReactNode;
  title: string;
  sub: string;
  date: string;
  status?: string | null;
  tone?: 'late' | 'soon';
  right?: ReactNode;
  /** Set when the job and its date can be tapped. */
  onPress?: () => void;
}) {
  const color =
    props.tone === 'late' ? styles.late : props.tone === 'soon' ? styles.soon : styles.plain;
  return (
    <View style={styles.row}>
      {props.left}
      <Pressable
        onPress={props.onPress}
        disabled={!props.onPress}
        accessible={!!props.onPress}
        accessibilityRole={props.onPress ? 'button' : undefined}
        style={styles.body}
      >
        <View style={styles.text}>
          <Text style={styles.title}>{props.title}</Text>
          <Text style={[styles.sub, props.onPress ? styles.link : null]}>{props.sub}</Text>
        </View>
        <View style={styles.when}>
          <Text style={[styles.date, color]}>{props.date}</Text>
          {props.status ? <Text style={[styles.date, color]}>{props.status}</Text> : null}
        </View>
      </Pressable>
      {props.right ?? <View style={styles.noMenu} />}
    </View>
  );
}

export function ScheduleRows({
  items,
  schedule,
}: {
  items: ScheduleItem[];
  schedule: ScheduleState;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const { now, isAdmin, showLocation } = schedule;

  return (
    <Card>
      {items.map((item, index) => {
        const o = item.occurrence;
        if (!o) {
          return (
            <View key={item.key} style={index > 0 ? styles.divided : null}>
              <Line
                left={<CalendarTile />}
                title={visitTitle(item.visit)}
                sub={visitDetail(item.visit, showLocation)}
                date={dueLabel(item.date, now)}
              />
            </View>
          );
        }
        const status = statusText(o, now);
        const late = o.date < now.toISOString().slice(0, 10);
        // Back to the prices from the companies that were asked.
        const requestId = isAdmin && o.finding ? o.task.requestId : null;
        const run = (action: (occurrence: Occurrence) => void) => () => {
          setOpen(null);
          action(o);
        };
        return (
          <View key={item.key} style={index > 0 ? styles.divided : null}>
            <Line
              left={<Tile occurrence={o} schedule={schedule} />}
              title={o.task.title}
              sub={rowDetail(o, showLocation)}
              date={dueLabel(o.date, now)}
              status={status}
              tone={late ? 'late' : status ? 'soon' : undefined}
              onPress={requestId ? () => schedule.openRequest(requestId) : undefined}
              right={
                // Everything behind this button is for the admin.
                isAdmin ? (
                  <Pressable
                    onPress={() => setOpen(open === item.key ? null : item.key)}
                    accessibilityRole="button"
                    accessibilityLabel="More options"
                    accessibilityHint={o.task.title}
                    accessibilityState={{ expanded: open === item.key }}
                    style={styles.touch}
                  >
                    <MoreVertical size={20} color={colors.slate500} />
                  </Pressable>
                ) : undefined
              }
            />
            {isAdmin && open === item.key ? (
              <View style={styles.options}>
                {o.flagged ? (
                  <>
                    <Option label="Find a technician" onPress={run(schedule.findTechnician)} />
                    <Option label="Skip this time" onPress={run(schedule.skip)} />
                  </>
                ) : null}
                <Option label="Remove task" onPress={run(schedule.remove)} />
              </View>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: target.rowWithSub,
    paddingLeft: space.md,
    paddingRight: space.xs,
    paddingVertical: space.sm,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  touch: {
    width: target.min,
    height: target.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: {
    width: 40,
    height: 40,
    marginHorizontal: (target.min - 40) / 2,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendar: { backgroundColor: colors.slate100 },
  alert: { backgroundColor: colors.amber100 },
  bang: { ...type.subtitle, color: colors.amber700 },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.slate400,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: target.min,
  },
  text: { flex: 1 },
  link: { color: colors.tealDark },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  when: { alignItems: 'flex-end' },
  date: { ...type.small },
  plain: { color: colors.ink },
  late: { color: colors.red700 },
  soon: { color: colors.amber700 },
  noMenu: { width: space.sm },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.lg,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  option: { minHeight: target.min, justifyContent: 'center' },
  optionText: { ...type.small, color: colors.tealDark },
});
