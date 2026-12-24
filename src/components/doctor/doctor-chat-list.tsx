import { router } from 'expo-router';
import { Archive, ChevronRight, MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  ChatActionsSheet,
  type ChatAction,
  type ChatActionTarget,
} from '@/components/doctor/chat-actions-sheet';
import { ChatRow } from '@/components/doctor/parts';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { useRefresh } from '@/hooks/use-refresh';
import { errorMessage } from '@/lib/errors';
import { colors, icon, radius, space } from '@/theme/tokens';
import {
  useDeleteDoctorChatMutation,
  useGetDoctorPatientsQuery,
  useOrganizeDoctorChatMutation,
  type DoctorPatient,
} from '@/redux/features/doctor';

const CHANGES: Record<
  Exclude<ChatAction, 'delete'>,
  { pinned?: boolean; archived?: boolean; unread?: boolean }
> = {
  pin: { pinned: true },
  unpin: { pinned: false },
  archive: { archived: true },
  unarchive: { archived: false },
  unread: { unread: true },
  read: { unread: false },
};

const byPinThenLatest = (a: DoctorPatient, b: DoctorPatient) =>
  (b.pinnedAt ?? '').localeCompare(a.pinnedAt ?? '') ||
  (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '');

function ArchivedRow({ count, unread }: { count: number; unread: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Archived, ${count} chats${unread ? `, ${unread} unread` : ''}`}
      onPress={() => router.push('/doctor/archived-chats')}
      style={({ pressed }) => [styles.archived, pressed && styles.archivedPressed]}
    >
      <View style={styles.archivedIcon}>
        <Archive size={icon.md} color={colors.primary} />
      </View>
      <AppText weight="semibold" style={styles.flex}>
        Archived
      </AppText>
      <AppText variant="caption" weight={unread ? 'bold' : 'regular'} tone={unread ? 'primary' : 'muted'}>
        {unread ? `${unread} unread` : count}
      </AppText>
      <ChevronRight size={icon.md} color={colors.textMuted} />
    </Pressable>
  );
}

export function DoctorChatList({ archived }: { archived: boolean }) {
  const patients = useGetDoctorPatientsQuery({});
  const { refreshing, onRefresh } = useRefresh(patients.refetch);
  const [menu, setMenu] = useState<ChatActionTarget | null>(null);
  const [deleting, setDeleting] = useState<ChatActionTarget | null>(null);
  const [deleteChat, deleteState] = useDeleteDoctorChatMutation();
  const [organize] = useOrganizeDoctorChatMutation();

  const all = (patients.data ?? []).filter((p) => p.conversationId && p.lastMessageAt);
  const chats = all.filter((p) => p.archived === archived).sort(byPinThenLatest);
  const archivedChats = archived ? [] : all.filter((p) => p.archived);
  const archivedUnread = archivedChats.filter((p) => p.unread > 0 || p.markedUnread).length;

  const onAction = (action: ChatAction, target: ChatActionTarget) => {
    setMenu(null);
    if (action === 'delete') {
      setDeleting(target);
      return;
    }
    organize({ conversationId: target.conversationId, ...CHANGES[action] })
      .unwrap()
      .catch((error: unknown) => Alert.alert('Chat not changed', errorMessage(error)));
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteChat(deleting.conversationId).unwrap();
      setDeleting(null);
    } catch (error) {
      setDeleting(null);
      Alert.alert('Chat not deleted', errorMessage(error));
    }
  };

  if (patients.isLoading)
    return (
      <View style={styles.pad}>
        <CardSkeleton count={4} />
      </View>
    );
  if (patients.isError && !patients.data)
    return (
      <View style={styles.pad}>
        <ErrorState error={patients.error} onRetry={patients.refetch} retrying={patients.isFetching} />
      </View>
    );

  return (
    <>
      <FlatList
        style={styles.root}
        data={chats}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          archivedChats.length ? <ArchivedRow count={archivedChats.length} unread={archivedUnread} /> : null
        }
        renderItem={({ item }) => (
          <ChatRow
            name={item.name}
            lastMessage={item.lastMessage}
            lastMessageAt={item.lastMessageAt}
            unread={item.unread}
            pinned={Boolean(item.pinnedAt)}
            markedUnread={item.markedUnread}
            tags={item.tags}
            onLongPress={() =>
              setMenu({
                conversationId: item.conversationId!,
                name: item.name,
                pinned: Boolean(item.pinnedAt),
                archived: item.archived,
                unread: item.unread > 0 || item.markedUnread,
              })
            }
            onPress={() =>
              router.push({
                pathname: '/doctor/chat/[conversationId]',
                params: { conversationId: item.conversationId!, patientId: item.id, name: item.name },
              })
            }
          />
        )}
        ListEmptyComponent={
          archived ? (
            <EmptyState
              icon={Archive}
              title="No archived chats"
              message="Long press a chat and choose Archive to move it here. New messages keep it here."
            />
          ) : (
            <EmptyState
              icon={MessageCircle}
              title="No conversations yet"
              message="Open My patients and tap the message icon to write to a patient."
            />
          )
        }
      />
      <ChatActionsSheet target={menu} onAction={onAction} onClose={() => setMenu(null)} />
      <ConfirmModal
        visible={Boolean(deleting)}
        title="Delete this chat?"
        detail={deleting?.name}
        message="The messages are removed from your app. The patient keeps their copy, and a new message starts the chat again."
        confirmLabel="Delete chat"
        busy={deleteState.isLoading}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  pad: { flex: 1, padding: space.lg, backgroundColor: colors.background },
  list: { padding: space.lg, gap: space.md, flexGrow: 1 },
  flex: { flex: 1 },
  archived: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
  },
  archivedPressed: { backgroundColor: colors.surfaceMuted },
  archivedIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
});
