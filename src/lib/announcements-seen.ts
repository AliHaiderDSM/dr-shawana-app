import * as SecureStore from 'expo-secure-store';

const PREFIX = 'ann-seen-';

export async function isAnnouncementSeen(id: string): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(`${PREFIX}${id}`)) === '1';
  } catch {
    return false;
  }
}

export async function markAnnouncementSeen(id: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(`${PREFIX}${id}`, '1');
  } catch {
    return;
  }
}
