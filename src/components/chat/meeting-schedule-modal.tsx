import { CalendarClock, Clock, type LucideIcon, Video, X, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { WheelBand, WheelPicker } from '@/components/ui/wheel-picker';
import { formatTime } from '@/lib/format';
import type { MeetingTimeInput } from '@/redux/features/chat';
import { colors, icon, radius, shadow, space, touch } from '@/theme/tokens';

const DAYS_AHEAD = 30;
const DURATIONS = [15, 30, 45, 60];
const HOURS_12 = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = Array.from({ length: 60 }, (_, m) => ({ value: m, label: String(m).padStart(2, '0') }));
const MERIDIEMS = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function dayLabel(day: Date, index: number) {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  return `${WEEKDAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
}

function initialChoice(startsAt?: string) {
  const base = startsAt ? new Date(startsAt) : new Date(Date.now() + 60 * 60_000);
  const minute = startsAt ? base.getMinutes() : 0;
  const today = startOfDay(new Date()).getTime();
  const offset = Math.round((startOfDay(base).getTime() - today) / 86_400_000);
  return { dayIndex: Math.min(Math.max(offset, 0), DAYS_AHEAD - 1), hour: base.getHours(), minute };
}

function Segment({
  label,
  selected,
  onPress,
  Icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  Icon?: LucideIcon;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.segment, selected && styles.segmentOn]}
    >
      {Icon ? <Icon size={icon.sm} color={selected ? colors.primary : colors.textMuted} /> : null}
      <AppText
        variant="label"
        weight="semibold"
        numberOfLines={1}
        style={selected ? styles.segmentTextOn : styles.segmentText}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function MeetingScheduleModal({
  visible,
  title,
  saveLabel,
  initial,
  saving,
  onSave,
  onClose,
}: {
  visible: boolean;
  title: string;
  saveLabel: string;
  initial?: { startsAt: string; durationMinutes: number };
  saving: boolean;
  onSave: (input: MeetingTimeInput, startNow: boolean) => void;
  onClose: () => void;
}) {
  const [startNow, setStartNow] = useState(!initial);
  const [choice, setChoice] = useState(() => initialChoice(initial?.startsAt));
  const [duration, setDuration] = useState(initial?.durationMinutes ?? 30);
  const [openedAt] = useState(() => Date.now());
  const today = startOfDay(new Date(openedAt));
  const days = Array.from(
    { length: DAYS_AHEAD },
    (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i),
  );
  const day = days[choice.dayIndex] ?? today;
  const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), choice.hour, choice.minute);
  const endsAt = new Date(startsAt.getTime() + duration * 60_000);
  const past = !startNow && startsAt.getTime() < openedAt;
  const nowEnds = new Date(openedAt + duration * 60_000);
  const clock = (d: Date) => formatTime(`${d.getHours()}:${d.getMinutes()}`);
  const actionLabel = startNow ? 'Start now' : saveLabel;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={saving ? undefined : onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close"
          onPress={saving ? undefined : onClose}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Video size={icon.md} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="subheading" numberOfLines={1}>
                {title}
              </AppText>
              <AppText variant="caption" tone="muted">
                Google Meet · the patient gets a notification
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              disabled={saving}
              onPress={onClose}
              style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
            >
              <X size={icon.sm} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.segments} accessibilityRole="tablist">
            <Segment label="Start now" Icon={Zap} selected={startNow} onPress={() => setStartNow(true)} />
            <Segment
              label="Pick a time"
              Icon={CalendarClock}
              selected={!startNow}
              onPress={() => setStartNow(false)}
            />
          </View>

          {startNow ? null : (
            <View style={styles.wheels}>
              <WheelBand />
              <WheelPicker
                label="Day"
                flex={2.2}
                items={days.map((d, i) => ({ value: i, label: dayLabel(d, i) }))}
                value={choice.dayIndex}
                onChange={(dayIndex) => setChoice((c) => ({ ...c, dayIndex }))}
              />
              <WheelPicker
                label="Hour"
                items={HOURS_12}
                value={choice.hour % 12 || 12}
                onChange={(h) => setChoice((c) => ({ ...c, hour: (h % 12) + (c.hour >= 12 ? 12 : 0) }))}
              />
              <WheelPicker
                label="Minute"
                items={MINUTES}
                value={choice.minute}
                onChange={(minute) => setChoice((c) => ({ ...c, minute }))}
              />
              <WheelPicker
                label="AM or PM"
                items={MERIDIEMS}
                value={choice.hour >= 12 ? 'PM' : 'AM'}
                onChange={(m) => setChoice((c) => ({ ...c, hour: (c.hour % 12) + (m === 'PM' ? 12 : 0) }))}
              />
            </View>
          )}

          <View style={styles.section}>
            <AppText variant="caption" weight="bold" tone="muted" style={styles.sectionTitle}>
              LENGTH
            </AppText>
            <View style={styles.segments} accessibilityRole="tablist">
              {DURATIONS.map((m) => (
                <Segment
                  key={m}
                  label={`${m} min`}
                  selected={m === duration}
                  onPress={() => setDuration(m)}
                />
              ))}
            </View>
          </View>

          <View style={[styles.summary, past && styles.summaryError]}>
            <Clock size={icon.md} color={past ? colors.danger : colors.primary} />
            <View style={styles.flex}>
              <AppText weight="semibold" style={past ? styles.errorText : undefined}>
                {startNow
                  ? `Now · until about ${clock(nowEnds)}`
                  : `${dayLabel(day, choice.dayIndex)} · ${clock(startsAt)} – ${clock(endsAt)}`}
              </AppText>
              <AppText variant="caption" tone={past ? undefined : 'muted'} style={past && styles.errorText}>
                {past
                  ? 'This time has passed. Choose a later time.'
                  : startNow
                    ? 'The patient is told right away and can join now.'
                    : 'Your phone time. The patient sees it in their own time.'}
              </AppText>
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              disabled={saving}
              onPress={onClose}
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.cancelPressed]}
            >
              <AppText weight="semibold" tone="primary" numberOfLines={1}>
                Cancel
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={actionLabel}
              accessibilityState={{ busy: saving, disabled: past }}
              disabled={saving || past}
              onPress={() =>
                onSave(
                  {
                    startsAt: (startNow ? new Date() : startsAt).toISOString(),
                    durationMinutes: duration,
                  },
                  startNow,
                )
              }
              style={({ pressed }) => [styles.button, styles.save, (pressed || past) && styles.savePressed]}
            >
              {saving ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <>
                  {startNow ? <Video size={icon.sm} color={colors.textInverse} /> : null}
                  <AppText weight="semibold" numberOfLines={1} style={styles.saveText}>
                    {actionLabel}
                  </AppText>
                </>
              )}
            </Pressable>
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
    padding: space.lg,
    backgroundColor: colors.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    gap: space.lg,
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  closePressed: { opacity: 0.6 },
  segments: {
    flexDirection: 'row',
    padding: space.xs,
    gap: space.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: 40,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
  },
  segmentOn: { backgroundColor: colors.surface, ...shadow },
  segmentText: { color: colors.textMuted },
  segmentTextOn: { color: colors.primary },
  wheels: { flexDirection: 'row', alignItems: 'center' },
  section: { gap: space.sm },
  sectionTitle: { letterSpacing: 0.6 },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  summaryError: { backgroundColor: colors.dangerSoft },
  errorText: { color: colors.danger },
  actions: { flexDirection: 'row', gap: space.sm },
  button: {
    flex: 1,
    flexDirection: 'row',
    gap: space.xs,
    minHeight: touch.minHeight,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cancelPressed: { backgroundColor: colors.surfaceMuted },
  save: { backgroundColor: colors.primary },
  savePressed: { opacity: 0.6 },
  saveText: { color: colors.textInverse },
});
