// Home's header, on the dark top: the location (the admin taps it to switch),
// notifications and the account.
import { useRouter } from 'expo-router';
import { Bell, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useNotifications } from '@/components/notifications/useNotifications';
import { unreadCount } from '@/logic/notifications';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

import { Avatar } from './Avatar';
import { LocationSwitcher } from './LocationSwitcher';

export function LocationHeader() {
  const router = useRouter();
  const profile = useProfile();
  const { title, subtitle } = useLocationScope();
  const [open, setOpen] = useState(false);
  const canSwitch = profile.role === 'admin';
  const unread = unreadCount(useNotifications().list);

  const titles = (
    <>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{title}</Text>
        {canSwitch ? <ChevronDown size={20} color={colors.slate50} /> : null}
      </View>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </>
  );

  return (
    <View style={styles.header}>
      {canSwitch ? (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${title}. Switch location`}
          style={styles.titles}
        >
          {titles}
        </Pressable>
      ) : (
        <View style={styles.titles}>{titles}</View>
      )}
      <Pressable
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        style={styles.bell}
      >
        <Bell size={24} color={colors.slate50} />
        {unread ? <View style={styles.dot} /> : null}
      </Pressable>
      <Pressable
        onPress={() => router.push('/team')}
        accessibilityRole="button"
        accessibilityLabel="Team and account"
      >
        <Avatar name={profile.name} />
      </Pressable>
      {canSwitch ? <LocationSwitcher visible={open} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  titles: { flex: 1, minHeight: target.min, justifyContent: 'center' },
  bell: { width: target.min, height: target.min, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.amber500,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  title: { ...type.subtitle, color: colors.slate50, flexShrink: 1 },
  subtitle: { ...type.small, color: colors.slate400 },
});
