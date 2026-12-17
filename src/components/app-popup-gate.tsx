import Constants from 'expo-constants';
import * as ExpoInAppUpdates from 'expo-in-app-updates';
import { Download } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { AnnouncementPopup } from '@/components/announcement-popup';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { compareVersions } from '@/lib/version';
import type { AppVersionPolicy } from '@/redux/features/app-version';
import { useGetAppVersionQuery } from '@/redux/features/app-version';
import {
  useGetDoctorAnnouncementsQuery,
  useGetPatientAnnouncementsQuery,
} from '@/redux/features/announcements';
import { useAppSelector } from '@/redux/hooks';
import { colors, icon, radius, space } from '@/theme/tokens';

const CURRENT = Constants.expoConfig?.version ?? '0.0.0';
const APP_STORE_URL = 'https://apps.apple.com/app/id6841970152';

type UpdateMode = 'force' | 'soft';

export function AppPopupGate() {
  const status = useAppSelector((s) => s.auth.status);
  const role = useAppSelector((s) => s.auth.role);
  const signedIn = status === 'signedIn';

  const { data: version, refetch } = useGetAppVersionQuery();
  const [later, setLater] = useState(false);
  const [storeHasUpdate, setStoreHasUpdate] = useState(false);

  const patient = useGetPatientAnnouncementsQuery(undefined, {
    skip: !signedIn || role !== 'patient',
  });
  const doctor = useGetDoctorAnnouncementsQuery(undefined, {
    skip: !signedIn || role !== 'doctor',
  });

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (__DEV__ || Platform.OS === 'web') return;
      try {
        const info = await ExpoInAppUpdates.checkForUpdate();
        if (active) setStoreHasUpdate(info.updateAvailable);
      } catch {
        if (active) setStoreHasUpdate(false);
      }
    };
    void run();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setLater(false);
        void refetch();
        void run();
      }
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [refetch]);

  const belowMinimum = version != null && compareVersions(CURRENT, version.minSupportedVersion) < 0;
  const mode: UpdateMode | null = belowMinimum ? 'force' : storeHasUpdate ? 'soft' : null;

  if (mode) {
    if (mode === 'soft' && later) return null;
    return <UpdateModal data={version ?? null} mode={mode} onLater={() => setLater(true)} />;
  }

  const announcements = role === 'doctor' ? doctor.data : patient.data;
  return <AnnouncementPopup announcements={announcements} />;
}

function UpdateModal({
  data,
  mode,
  onLater,
}: {
  data: AppVersionPolicy | null;
  mode: UpdateMode;
  onLater: () => void;
}) {
  const ios = Platform.OS === 'ios';
  const storeUrl = ios ? (data?.iosUrl ?? APP_STORE_URL) : data?.androidUrl;
  const openStore = async () => {
    const started = ios ? false : await ExpoInAppUpdates.startUpdate(mode === 'force').catch(() => false);
    if (!started && storeUrl) void Linking.openURL(storeUrl).catch(() => undefined);
    if (mode === 'soft') onLater();
  };

  const title = mode === 'force' ? 'Update required' : 'Update available';
  const body =
    data?.message ??
    (mode === 'force'
      ? 'A new version of the app is available. Please update to keep using it.'
      : 'A new version with improvements is available.');

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={mode === 'soft' ? onLater : undefined}
    >
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          <View style={styles.badge}>
            <Download size={icon.lg} color={colors.primary} />
          </View>
          <AppText variant="subheading" center>
            {title}
          </AppText>
          <AppText variant="label" tone="muted" center>
            {body}
          </AppText>
          <View style={styles.actions}>
            {mode === 'soft' ? (
              <View style={styles.flex}>
                <Button label="Later" variant="secondary" onPress={onLater} />
              </View>
            ) : null}
            <View style={styles.flex}>
              <Button label="Update" onPress={() => void openStore()} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
    backgroundColor: colors.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: space.md,
    padding: space.xxl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  badge: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  actions: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: space.xs },
  flex: { flex: 1 },
});
