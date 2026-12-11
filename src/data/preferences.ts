// "Tell me when" switches. Kept on this phone; M11 reads them before showing a toast.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const NOTIFY_OPTIONS = [
  { key: 'reply', label: 'A repair company replies' },
  { key: 'invoice', label: 'An invoice is found' },
  { key: 'maintenance', label: 'Maintenance is due' },
  { key: 'problem', label: 'A manager reports a problem' },
] as const;

export type NotifyKey = (typeof NOTIFY_OPTIONS)[number]['key'];
export type NotifyPrefs = Record<NotifyKey, boolean>;

export const DEFAULT_PREFS: NotifyPrefs = {
  reply: true,
  invoice: true,
  maintenance: true,
  problem: true,
};

const storageKey = (userId: string) => `notify:${userId}`;

export async function loadPrefs(userId: string): Promise<NotifyPrefs> {
  const saved = await AsyncStorage.getItem(storageKey(userId));
  return { ...DEFAULT_PREFS, ...(saved ? JSON.parse(saved) : null) };
}

export async function savePrefs(userId: string, prefs: NotifyPrefs): Promise<void> {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(prefs));
}
