import { Reply, Trash2, type LucideIcon } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/app-text';
import { colors, icon, radius, space, touch } from '@/theme/tokens';

function Option({
  Icon,
  label,
  danger = false,
  onPress,
}: {
  Icon: LucideIcon;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
    >
      <Icon size={icon.md} color={danger ? colors.danger : colors.text} />
      <AppText weight="medium" tone={danger ? 'danger' : 'default'}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function MessageActionsSheet({
  visible,
  preview,
  canDelete,
  onReply,
  onDelete,
  onClose,
}: {
  visible: boolean;
  preview: string;
  canDelete: boolean;
  onReply: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.preview}>
            <AppText variant="label" tone="muted" numberOfLines={2}>
              {preview}
            </AppText>
          </View>
          <Option Icon={Reply} label="Reply" onPress={onReply} />
          {canDelete ? <Option Icon={Trash2} label="Delete for everyone" danger onPress={onDelete} /> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    paddingTop: space.sm,
    paddingHorizontal: space.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginBottom: space.md,
  },
  preview: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    marginBottom: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    minHeight: touch.minHeight,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
  },
  optionPressed: { backgroundColor: colors.surfaceMuted },
});
