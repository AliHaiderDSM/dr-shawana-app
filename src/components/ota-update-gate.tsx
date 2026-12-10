import * as Updates from 'expo-updates';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { colors, space } from '@/theme/tokens';

const UPDATE_TIMEOUT_MS = 10000;

export function OtaUpdateGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(__DEV__ || Platform.OS === 'web' || !Updates.isEnabled);

  useEffect(() => {
    if (ready) return;
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setReady(true);
      }
    };
    const timer = setTimeout(finish, UPDATE_TIMEOUT_MS);
    const run = async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable && !done) {
          await Updates.fetchUpdateAsync();
          if (!done) {
            clearTimeout(timer);
            await Updates.reloadAsync();
            return;
          }
        }
      } catch {
        finish();
      } finally {
        clearTimeout(timer);
        finish();
      }
    };
    void run();
    return () => clearTimeout(timer);
  }, [ready]);

  if (!ready) {
    return (
      <View style={styles.root}>
        <ActivityIndicator color={colors.primary} size="large" />
        <AppText variant="label" tone="muted" center style={styles.text}>
          Getting the latest version…
        </AppText>
      </View>
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: space.xxl,
    backgroundColor: colors.background,
  },
  text: { marginTop: space.xs },
});
