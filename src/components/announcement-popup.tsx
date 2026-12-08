import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { addAnnouncementView, getAnnouncementViews } from '@/lib/announcements-seen';
import type { Announcement } from '@/redux/features/announcements';
import { colors, icon, radius, space, touch } from '@/theme/tokens';

const seenKey = (a: Announcement) => `${a.id}_${(a.updatedAt ?? '').replace(/\D/g, '')}`;

export function AnnouncementPopup({ announcements }: { announcements: Announcement[] | undefined }) {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [aspect, setAspect] = useState<{ url: string; ratio: number } | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!announcements?.length) {
        if (active) setReady(false);
        return;
      }
      const seen = new Set<string>();
      for (const a of announcements) {
        const views = await getAnnouncementViews(seenKey(a));
        if (views >= Math.max(1, a.showCount)) seen.add(a.id);
      }
      if (active) {
        setHidden(seen);
        setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [announcements]);

  const current = ready ? (announcements?.find((a) => !hidden.has(a.id)) ?? null) : null;

  useEffect(() => {
    const url = current?.imageUrl;
    if (!url) return;
    let active = true;
    Image.getSize(
      url,
      (width, height) => {
        if (active && width > 0 && height > 0) setAspect({ url, ratio: width / height });
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [current?.imageUrl]);

  const aspectRatio = aspect && aspect.url === current?.imageUrl ? aspect.ratio : null;

  const dismiss = (a: Announcement) => {
    void addAnnouncementView(seenKey(a));
    setHidden((prev) => new Set(prev).add(a.id));
  };

  const openCta = (a: Announcement) => {
    if (a.ctaUrl) void Linking.openURL(a.ctaUrl).catch(() => undefined);
    dismiss(a);
  };

  if (!current) return null;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => dismiss(current)}
            style={styles.close}
            hitSlop={space.sm}
          >
            <X size={icon.md} color={colors.textMuted} />
          </Pressable>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {current.imageUrl ? (
              <Image
                source={{ uri: current.imageUrl }}
                style={[styles.image, { aspectRatio: aspectRatio ?? 16 / 9 }]}
                resizeMode="cover"
              />
            ) : null}
            <AppText variant="subheading" center>
              {current.title}
            </AppText>
            <AppText variant="label" tone="muted" center>
              {current.body}
            </AppText>
          </ScrollView>
          {current.ctaLabel ? (
            <Button label={current.ctaLabel} onPress={() => openCta(current)} />
          ) : (
            <Button label="Got it" variant="secondary" onPress={() => dismiss(current)} />
          )}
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
    maxWidth: 400,
    maxHeight: '88%',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  close: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    zIndex: 1,
    width: touch.minHeight,
    height: touch.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  content: { gap: space.sm, paddingVertical: space.xs },
});
