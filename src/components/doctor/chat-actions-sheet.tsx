import {
  Archive,
  ArchiveRestore,
  MessageCircle,
  MessageCircleOff,
  Pin,
  PinOff,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/app-text';
import { colors, icon, radius, space, touch } from '@/theme/tokens';

export type ChatAction = 'pin' | 'unpin' | 'archive' | 'unarchive' | 'unread' | 'read' | 'delete';

export interface ChatActionTarget {
  conversationId: string;
  name: string;
  pinned: boolean;
  archived: boolean;
  unread: boolean;
}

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

export function ChatActionsSheet({
  target,
  onAction,
  onClose,
}: {
  target: ChatActionTarget | null;
  onAction: (action: ChatAction, target: ChatActionTarget) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const act = (action: ChatAction) => {
    if (target) onAction(action, target);
  };
  return (
    <Modal
      visible={Boolean(target)}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
        {target ? (
          <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]} accessibilityViewIsModal>
            <View style={styles.handle} />
            <AppText variant="subheading" numberOfLines={1} style={styles.title}>
              {target.name}
            </AppText>
            {target.archived ? null : (
              <Option
                Icon={target.pinned ? PinOff : Pin}
                label={target.pinned ? 'Unpin chat' : 'Pin chat'}
                onPress={() => act(target.pinned ? 'unpin' : 'pin')}
              />
            )}
            <Option
              Icon={target.archived ? ArchiveRestore : Archive}
              label={target.archived ? 'Unarchive chat' : 'Archive chat'}
              onPress={() => act(target.archived ? 'unarchive' : 'archive')}
            />
            <Option
              Icon={target.unread ? MessageCircleOff : MessageCircle}
              label={target.unread ? 'Mark as read' : 'Mark as unread'}
              onPress={() => act(target.unread ? 'read' : 'unread')}
            />
            <Option Icon={Trash2} label="Delete chat" danger onPress={() => act('delete')} />
          </View>
        ) : null}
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
  title: { paddingHorizontal: space.sm, marginBottom: space.sm },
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
