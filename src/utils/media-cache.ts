import { cacheDirectory, downloadAsync, getInfoAsync, makeDirectoryAsync } from 'expo-file-system/legacy';

const DIR = `${cacheDirectory ?? ''}chat-media/`;
let ensured: Promise<void> | null = null;

function ensureDir() {
  if (!ensured) {
    ensured = (async () => {
      const info = await getInfoAsync(DIR);
      if (!info.exists) await makeDirectoryAsync(DIR, { intermediates: true });
    })().catch(() => {
      ensured = null;
    });
  }
  return ensured;
}

function extensionOf(name: string, contentType: string) {
  const fromName = name.includes('.') ? name.split('.').pop()?.toLowerCase() : '';
  if (fromName && fromName.length >= 1 && fromName.length <= 5) return fromName;
  const fromType = contentType.includes('/') ? contentType.split('/')[1]?.toLowerCase() : '';
  return fromType || 'bin';
}

function pathFor(id: string, name: string, contentType: string) {
  return `${DIR}${id}.${extensionOf(name, contentType)}`;
}

export async function cachedMediaUri(
  id: string,
  name: string,
  contentType: string,
): Promise<string | null> {
  await ensureDir();
  const info = await getInfoAsync(pathFor(id, name, contentType));
  return info.exists ? info.uri : null;
}

export async function downloadMediaToCache(
  id: string,
  name: string,
  contentType: string,
  url: string,
): Promise<string> {
  await ensureDir();
  const target = pathFor(id, name, contentType);
  const info = await getInfoAsync(target);
  if (info.exists) return info.uri;
  const result = await downloadAsync(url, target);
  return result.uri;
}
