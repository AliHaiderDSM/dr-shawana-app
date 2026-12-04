import Constants from 'expo-constants';
import { Download } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { compareVersions } from '@/lib/version';
import { useGetAppVersionQuery } from '@/redux/features/app-version';
import { colors, icon, radius, space } from '@/theme/tokens';

const CURRENT = Constants.expoConfig?.version ?? '0.0.0';

export function AppUpdateGate() {
  const { data, refetch } = useGetAppVersionQuery();
  const [later, setLater] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setLater(false);
        void refetch();
      }
    });
    return () => sub.remove();
  }, [refetch]);

  if (!data) return null;

  const mode =
    compareVersions(CURRENT, data.minSupportedVersion) < 0
      ? 'force'
      : compareVersions(CURRENT, data.latestVersion) < 0
        ? 'soft'
        : null;

  if (!mode || (mode === 'soft' && later)) return null;

  const storeUrl = Platform.OS === 'ios' ? (data.iosUrl ?? data.androidUrl) : data.androidUrl;
  const openStore = () => {
    if (storeUrl) void Linking.openURL(storeUrl).catch(() => undefined);
  };

  const title = mode === 'force' ? 'Update required' : 'Update available';
  const body =
    data.message ??
    (mode === 'force'
      ? 'A new version of the app is available. Please update to keep using it.'
      : 'A new version with improvements is available.');

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={mode === 'soft' ? () => setLater(true) : undefined}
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
                <Button label="Later" variant="secondary" onPress={() => setLater(true)} />
              </View>
            ) : null}
            <View style={styles.flex}>
              <Button label="Update" onPress={openStore} />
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
