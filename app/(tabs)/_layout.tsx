import { Tabs } from 'expo-router/js-tabs';

import { NotificationWatcher } from '@/components/notifications/NotificationWatcher';
import { TabBar, type TabKey } from '@/components/TabBar';

const ROUTES: Record<TabKey, string> = {
  home: 'index',
  equipment: 'equipment',
  repairs: 'repairs',
  schedule: 'schedule',
};

export default function TabsLayout() {
  return (
    <>
      <NotificationWatcher />
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={({ state, navigateToTab }) => {
          const current = state.routes[state.index]?.name;
          const active = (Object.keys(ROUTES) as TabKey[]).find((key) => ROUTES[key] === current);
          return (
            <TabBar
              active={active ?? 'home'}
              onSelect={(tab) => {
                const route = state.routes.find((r) => r.name === ROUTES[tab]);
                if (route) navigateToTab(route.key);
              }}
            />
          );
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="equipment" />
        <Tabs.Screen name="repairs" />
        <Tabs.Screen name="schedule" />
      </Tabs>
    </>
  );
}
