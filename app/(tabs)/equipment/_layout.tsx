import { Stack } from 'expo-router';

/** The list, and a machine's page on top of it, both with the tab bar. */
export default function EquipmentLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
