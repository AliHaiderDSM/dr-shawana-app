import * as SecureStore from 'expo-secure-store';

const PREFIX = 'ann-seen-';

export async function getAnnouncementViews(key: string): Promise<number> {
  try {
    const value = await SecureStore.getItemAsync(`${PREFIX}${key}`);
    const n = value ? Number.parseInt(value, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export async function addAnnouncementView(key: string): Promise<void> {
  try {
    const current = await getAnnouncementViews(key);
    await SecureStore.setItemAsync(`${PREFIX}${key}`, String(current + 1));
  } catch {
    return;
  }
}
