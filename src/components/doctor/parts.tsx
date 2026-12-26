import { ChevronRight, MapPin, Pin } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { StatusBadge, type BadgeTone } from '@/components/ui/status-badge';
import { chatPreview } from '@/lib/chat-preview';
import { appointmentNumber, formatDate, formatDateTime, formatTime } from '@/lib/format';
import { colors, icon, radius, shadow, space, touch } from '@/theme/tokens';

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const today = () => isoDay(new Date());

export const STATUS_TONE: Record<string, { label: string; tone: BadgeTone }> = {
  booked: { label: 'Booked', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export function dayLabel(date: string) {
  const now = today();
  if (date === now) return 'Today';
  const next = new Date(`${now}T00:00:00`);
  next.setDate(next.getDate() + 1);
  const tomorrow = isoDay(next);
  return date === tomorrow ? 'Tomorrow' : formatDate(date);
}

export function Initials({
  text,
  size = 44,
  tone = 'primary',
}: {
  text: string;
  size?: number;
  tone?: 'primary' | 'soft';
}) {
  return (
    <View
      style={[
        styles.initials,
        { width: size, height: size },
        tone === 'primary' ? styles.initialsPrimary : styles.initialsSoft,
      ]}
    >
      <AppText
        weight="bold"
        style={tone === 'primary' ? styles.initialsTextPrimary : styles.initialsTextSoft}
      >
        {text}
      </AppText>
    </View>
  );
}

export function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View style={styles.unread}>
      <AppText variant="caption" weight="bold" style={styles.unreadText}>
        {count > 99 ? '99+' : count}
      </AppText>
    </View>
  );
}

export function RowCard({
  onPress,
  onLongPress,
  longPressHint,
  label,
  children,
  right,
}: {
  onPress?: () => void;
  onLongPress?: () => void;
  longPressHint?: string;
  label: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={longPressHint}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: longPressHint }] : undefined}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {children}
      {right ?? <ChevronRight size={icon.md} color={colors.textMuted} />}
    </Pressable>
  );
}

const VISIT_LABEL: Record<string, string> = { new: 'New visit', followup: 'Follow up' };
const MODE_LABEL: Record<string, string> = { physical: 'In clinic', online: 'Online' };

export const meetingParams = (a: { id: string; mode: string; status: string }) =>
  a.mode === 'online' && a.status !== 'cancelled' ? { meetingAppointmentId: a.id } : {};

export const scheduleDetail = (a: {
  appointmentNo: number;
  repeatNo?: number | null;
  visitType: string;
  mode: string;
}) =>
  '#' +
  appointmentNumber(a) +
  ' · ' +
  (VISIT_LABEL[a.visitType] ?? a.visitType) +
  ' · ' +
  (MODE_LABEL[a.mode] ?? a.mode);

export function ScheduleRow({
  date,
  timeFrom,
  name,
  detail,
  branch,
  status,
  onPress,
}: {
  date: string;
  timeFrom: string;
  name: string;
  detail: string;
  branch: string;
  status: string;
  onPress: () => void;
}) {
  const s = STATUS_TONE[status] ?? { label: status, tone: 'neutral' as const };
  return (
    <RowCard label={`${name}, ${dayLabel(date)} ${formatTime(timeFrom)}`} onPress={onPress}>
      <View style={styles.time}>
        <AppText variant="label" weight="bold" tone="primary">
          {formatTime(timeFrom)}
        </AppText>
        <AppText variant="caption" tone="muted">
          {dayLabel(date)}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText weight="semibold" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {detail}
        </AppText>
        <View style={styles.meta}>
          <MapPin size={12} color={colors.textMuted} />
          <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
            {branch}
          </AppText>
          <StatusBadge label={s.label} tone={s.tone} />
        </View>
      </View>
    </RowCard>
  );
}

export function ChatRow({
  name,
  lastMessage,
  lastMessageMine = false,
  lastMessageAt,
  unread,
  pinned = false,
  markedUnread = false,
  tags,
  onPress,
  onLongPress,
}: {
  name: string;
  lastMessage: string | null;
  lastMessageMine?: boolean;
  lastMessageAt: string | null;
  unread: number;
  pinned?: boolean;
  markedUnread?: boolean;
  tags?: { name: string; color: string }[];
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const fresh = unread > 0 || markedUnread;
  return (
    <RowCard
      label={`${name}${pinned ? ', pinned' : ''}${unread ? `, ${unread} new` : markedUnread ? ', marked unread' : ''}`}
      onPress={onPress}
      onLongPress={onLongPress}
      longPressHint={onLongPress ? 'Long press to pin, archive or mark unread' : undefined}
      right={
        <View style={styles.chatSide}>
          {pinned ? <Pin size={icon.sm} color={colors.textMuted} /> : null}
          {unread ? <UnreadBadge count={unread} /> : markedUnread ? <View style={styles.unreadDot} /> : null}
        </View>
      }
    >
      <Initials text={name.trim().slice(0, 1).toUpperCase() || 'P'} tone="soft" />
      <View style={styles.flex}>
        <View style={styles.between}>
          <AppText weight={fresh ? 'bold' : 'semibold'} numberOfLines={1} style={styles.flex}>
            {name}
          </AppText>
          {lastMessageAt ? (
            <AppText variant="caption" tone="muted">
              {formatDateTime(lastMessageAt)}
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption" tone={fresh ? 'default' : 'muted'} numberOfLines={1}>
          {chatPreview(lastMessage, lastMessageMine) ?? 'Start the conversation'}
        </AppText>
        {tags && tags.length ? (
          <View style={styles.tagRow}>
            {tags.slice(0, 4).map((tag, i) => (
              <View key={`${tag.name}-${i}`} style={styles.tagPill}>
                <View style={[styles.tagDot, { backgroundColor: tag.color }]} />
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {tag.name}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </RowCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  between: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xxs },
  initials: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  initialsPrimary: { backgroundColor: colors.primary },
  initialsSoft: { backgroundColor: colors.primarySoft },
  initialsTextPrimary: { color: colors.textInverse },
  initialsTextSoft: { color: colors.primarySoftText },
  unread: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: colors.textInverse, fontSize: 11, lineHeight: 13 },
  unreadDot: { width: 14, height: 14, borderRadius: radius.pill, backgroundColor: colors.accent },
  chatSide: { alignItems: 'center', justifyContent: 'center', gap: space.xs, minWidth: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    minHeight: touch.minHeight,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  rowPressed: { backgroundColor: colors.surfaceMuted },
  time: {
    width: 76,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    gap: space.xxs,
  },
  chatRight: { alignItems: 'flex-end', gap: space.xxs },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxs,
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tagDot: { width: 8, height: 8, borderRadius: radius.pill },
});
