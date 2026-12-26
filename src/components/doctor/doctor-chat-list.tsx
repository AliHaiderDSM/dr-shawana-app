import { router } from 'expo-router';
import { Archive, ChevronRight, MessageCircle, MessageCircleOff, Tag } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  ChatActionsSheet,
  type ChatAction,
  type ChatActionTarget,
} from '@/components/doctor/chat-actions-sheet';
import { ChatRow } from '@/components/doctor/parts';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { useRefresh } from '@/hooks/use-refresh';
import { errorMessage } from '@/lib/errors';
import { colors, icon, radius, space } from '@/theme/tokens';
import {
  useGetDoctorPatientsQuery,
  useGetDoctorTagsQuery,
  useOrganizeDoctorChatMutation,
  type DoctorPatient,
} from '@/redux/features/doctor';

const CHANGES: Record<ChatAction, { pinned?: boolean; archived?: boolean; unread?: boolean }> = {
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

type ChatFilter = { kind: 'all' } | { kind: 'unread' } | { kind: 'tag'; name: string; color: string };

const isUnread = (p: DoctorPatient) => p.unread > 0 || p.markedUnread;

const countLabel = (count: number) => (count > 99 ? '99+' : String(count));

function FilterChip({
  label,
  count,
  color,
  active,
  onPress,
}: {
  label: string;
  count?: number;
  color?: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={count ? `${label}, ${count}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.chipPressed]}
    >
      {color ? <View style={[styles.chipDot, { backgroundColor: color }]} /> : null}
      <AppText
        variant="label"
        weight={active ? 'semibold' : 'medium'}
        numberOfLines={1}
        style={{ color: active ? colors.primarySoftText : colors.text }}
      >
        {label}
      </AppText>
      {count ? (
        <AppText
          variant="caption"
          weight="semibold"
          style={{ color: active ? colors.primarySoftText : colors.textMuted }}
        >
          {countLabel(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

function ChatFilters({
  filter,
  onChange,
  unread,
  tags,
}: {
  filter: ChatFilter;
  onChange: (filter: ChatFilter) => void;
  unread: number;
  tags: { name: string; color: string }[];
}) {
  const isTag = (name: string) => filter.kind === 'tag' && filter.name === name;
  return (
    <View style={styles.filtersBar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        accessibilityRole="tablist"
      >
        <FilterChip label="All" active={filter.kind === 'all'} onPress={() => onChange({ kind: 'all' })} />
        <FilterChip
          label="Unread"
          count={unread}
          active={filter.kind === 'unread'}
          onPress={() => onChange({ kind: 'unread' })}
        />
        {tags.map((tag) => (
          <FilterChip
            key={tag.name}
            label={tag.name}
            color={tag.color}
            active={isTag(tag.name)}
            onPress={() => onChange(isTag(tag.name) ? { kind: 'all' } : { kind: 'tag', ...tag })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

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
  const [organize] = useOrganizeDoctorChatMutation();
  const tags = useGetDoctorTagsQuery(undefined, { skip: archived });
  const [filter, setFilter] = useState<ChatFilter>({ kind: 'all' });

  const all = (patients.data ?? []).filter((p) => p.conversationId && p.lastMessageAt);
  const listed = all.filter((p) => p.archived === archived).sort(byPinThenLatest);
  const chats = listed.filter((p) =>
    filter.kind === 'unread'
      ? isUnread(p)
      : filter.kind === 'tag'
        ? p.tags.some((t) => t.name === filter.name)
        : true,
  );
  const unreadCount = listed.filter(isUnread).length;
  const archivedChats = archived ? [] : all.filter((p) => p.archived);
  const archivedUnread = archivedChats.filter(isUnread).length;
  const filtered = filter.kind !== 'all';

  const onAction = (action: ChatAction, target: ChatActionTarget) => {
    setMenu(null);
    organize({ conversationId: target.conversationId, ...CHANGES[action] })
      .unwrap()
      .catch((error: unknown) => Alert.alert('Chat not changed', errorMessage(error)));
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
      {archived ? null : (
        <ChatFilters
          filter={filter}
          onChange={setFilter}
          unread={unreadCount}
          tags={(tags.data ?? []).map((t) => ({ name: t.name, color: t.color }))}
        />
      )}
      <FlatList
        style={styles.root}
        data={chats}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          archivedChats.length && !filtered ? (
            <ArchivedRow count={archivedChats.length} unread={archivedUnread} />
          ) : null
        }
        renderItem={({ item }) => (
          <ChatRow
            name={item.name}
            lastMessage={item.lastMessage}
            lastMessageMine={item.lastMessageMine}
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
          filter.kind === 'unread' ? (
            <EmptyState
              icon={MessageCircleOff}
              title="No unread chats"
              message="You have read every message. Tap All to see your chats."
            />
          ) : filter.kind === 'tag' ? (
            <EmptyState
              icon={Tag}
              title={`No chats tagged ${filter.name}`}
              message="Patients with this tag have no chat yet. Tap All to see your chats."
            />
          ) : archived ? (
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
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  pad: { flex: 1, padding: space.lg, backgroundColor: colors.background },
  list: { padding: space.lg, gap: space.md, flexGrow: 1 },
  flex: { flex: 1 },
  filtersBar: {
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  filters: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 34,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  chipPressed: { opacity: 0.8 },
  chipDot: { width: 10, height: 10, borderRadius: radius.pill },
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
