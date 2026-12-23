import { CalendarClock, Pencil, Video } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { formatDate, formatTime } from '@/lib/format';
import type { ChatMeeting } from '@/redux/features/chat';
import { colors, icon, radius, space } from '@/theme/tokens';

export type MeetingState = 'upcoming' | 'open' | 'ended' | 'cancelled';

const clock = (iso: string) => {
  const d = new Date(iso);
  return formatTime(`${d.getHours()}:${d.getMinutes()}`);
};

export const meetingWhen = (meeting: Pick<ChatMeeting, 'startsAt' | 'endsAt'>) =>
  `${formatDate(meeting.startsAt)} · ${clock(meeting.startsAt)} – ${clock(meeting.endsAt)}`;

export function meetingState(meeting: ChatMeeting, now = Date.now()): MeetingState {
  if (meeting.status === 'cancelled') return 'cancelled';
  if (now > new Date(meeting.joinClosesAt).getTime()) return 'ended';
  if (now >= new Date(meeting.joinOpensAt).getTime()) return 'open';
  return 'upcoming';
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

const LABELS: Record<MeetingState, string> = {
  upcoming: 'Upcoming',
  open: 'Open now',
  ended: 'Ended',
  cancelled: 'Cancelled',
};

export function MeetingCard({
  meeting,
  joining,
  joinLabel = 'Join meeting',
  onJoin,
  onManage,
}: {
  meeting: ChatMeeting;
  joining: boolean;
  joinLabel?: string;
  onJoin: () => void;
  onManage?: () => void;
}) {
  const live = meeting.status === 'scheduled';
  const now = useNow(live);
  const state = meetingState(meeting, now);
  const changeable = Boolean(onManage) && (state === 'upcoming' || state === 'open');
  const muted = state === 'ended' || state === 'cancelled';
  return (
    <Pressable
      accessibilityRole="summary"
      accessibilityLabel={`Video consultation, ${meetingWhen(meeting)}, ${LABELS[state]}`}
      accessibilityHint={changeable ? 'Long press to change the time or cancel' : undefined}
      onLongPress={changeable ? onManage : undefined}
      delayLongPress={400}
      style={[styles.card, muted && styles.muted]}
    >
      <View style={styles.head}>
        <View style={[styles.iconWrap, muted && styles.iconMuted]}>
          <Video size={icon.md} color={muted ? colors.textMuted : colors.primary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="caption" weight="bold" tone={muted ? 'muted' : 'primary'} style={styles.tag}>
            VIDEO CONSULTATION
          </AppText>
          <AppText weight="semibold" style={state === 'cancelled' && styles.struck}>
            {meetingWhen(meeting)}
          </AppText>
        </View>
        {changeable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change the time or cancel"
            hitSlop={8}
            onPress={onManage}
            style={styles.edit}
          >
            <Pencil size={icon.sm} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.badge, styles[state]]}>
        <AppText variant="caption" weight="semibold" style={{ color: BADGE_TEXT[state] }}>
          {LABELS[state]}
        </AppText>
      </View>
      {state === 'open' ? (
        <Button label={joinLabel} icon={Video} loading={joining} onPress={onJoin} />
      ) : state === 'upcoming' ? (
        <View style={styles.note}>
          <CalendarClock size={icon.sm} color={colors.textMuted} />
          <AppText variant="caption" tone="muted" style={styles.flex}>
            Opens at {clock(meeting.joinOpensAt)}
            {formatDate(meeting.joinOpensAt) !== formatDate(new Date(now).toISOString())
              ? `, ${formatDate(meeting.joinOpensAt)}`
              : ''}
          </AppText>
        </View>
      ) : (
        <AppText variant="caption" tone="muted">
          {state === 'ended' ? 'This consultation has ended.' : 'This consultation was cancelled.'}
        </AppText>
      )}
    </Pressable>
  );
}

const BADGE_TEXT: Record<MeetingState, string> = {
  upcoming: colors.info,
  open: colors.success,
  ended: colors.textMuted,
  cancelled: colors.danger,
};

const styles = StyleSheet.create({
  card: {
    width: 280,
    maxWidth: '100%',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  muted: { backgroundColor: colors.surfaceMuted },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  iconMuted: { backgroundColor: colors.neutralSoft },
  flex: { flex: 1, minWidth: 0 },
  tag: { letterSpacing: 0.6 },
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
  edit: { padding: space.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.pill,
  },
  upcoming: { backgroundColor: colors.infoSoft },
  open: { backgroundColor: colors.successSoft },
  ended: { backgroundColor: colors.neutralSoft },
  cancelled: { backgroundColor: colors.dangerSoft },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
