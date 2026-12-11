// The quieter parts of Home, sitting straight on the page: what was fixed, what is next.
import { CircleCheck } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { shortDate } from '@/logic/dates';
import { rowDetail, statusText, visitDetail, visitTitle, type ScheduleItem } from '@/logic/upkeep';
import { colors, radius, space, target, type } from '@/theme/tokens';

export function FixedRow(props: {
  title: string;
  sub?: string;
  when: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={[props.label, props.sub, props.when].filter(Boolean).join(', ')}
      style={styles.row}
    >
      <CircleCheck size={22} color={colors.tealDark} />
      <View style={styles.text}>
        <Text style={styles.title}>{props.title}</Text>
        {props.sub ? <Text style={styles.sub}>{props.sub}</Text> : null}
      </View>
      <Text style={styles.sub}>{props.when}</Text>
    </Pressable>
  );
}

export function ComingRow(props: {
  item: ScheduleItem;
  today: Date;
  showLocation: boolean;
  onPress: () => void;
}) {
  const { item, showLocation } = props;
  const o = item.occurrence;
  const title = o ? o.task.title : visitTitle(item.visit);
  const detail = o ? rowDetail(o, showLocation) : visitDetail(item.visit, showLocation);
  const late = o && item.date < props.today.toISOString().slice(0, 10);
  const [month, day] = shortDate(item.date).split(' ');
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}, ${shortDate(item.date)}`}
      style={styles.row}
    >
      <View style={styles.date}>
        <Text style={styles.sub}>{month}</Text>
        <Text style={styles.day}>{day}</Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{detail}</Text>
        {late ? <Text style={styles.late}>{statusText(o, props.today)}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.min,
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
  },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  late: { ...type.small, color: colors.red700 },
  date: {
    width: 48,
    paddingVertical: space.xs,
    alignItems: 'center',
    backgroundColor: colors.slate100,
    borderRadius: radius.chip,
  },
  day: { ...type.subtitle, color: colors.ink },
});
