import { type ReactNode, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { WheelBand, WheelPicker } from '@/components/ui/wheel-picker';
import { formatTime } from '@/lib/format';
import type { MeetingTimeInput } from '@/redux/features/chat';
import { colors, radius, space, touch } from '@/theme/tokens';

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

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <AppText variant="label" weight="semibold" style={selected ? styles.chipTextOn : undefined}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="caption" weight="bold" tone="muted" style={styles.sectionTitle}>
        {title}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {children}
      </ScrollView>
    </View>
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
          <AppText variant="subheading" center>
            {title}
          </AppText>
          <View style={styles.modes}>
            <Chip label="Start now" selected={startNow} onPress={() => setStartNow(true)} />
            <Chip label="Pick a time" selected={!startNow} onPress={() => setStartNow(false)} />
          </View>
          {startNow ? null : (
            <>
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
            </>
          )}
          <Row title="LENGTH">
            {DURATIONS.map((m) => (
              <Chip key={m} label={`${m} min`} selected={m === duration} onPress={() => setDuration(m)} />
            ))}
          </Row>
          <View style={[styles.summary, past && styles.summaryError]}>
            <AppText weight="semibold" center>
              {startNow
                ? `Now · until about ${clock(nowEnds)}`
                : `${dayLabel(day, choice.dayIndex)} · ${clock(startsAt)} – ${clock(endsAt)}`}
            </AppText>
            <AppText
              variant="caption"
              tone={past ? undefined : 'muted'}
              center
              style={past && styles.errorText}
            >
              {past
                ? 'This time has passed. Choose a later time.'
                : startNow
                  ? 'The patient is told right away and can join now.'
                  : 'Your phone time. The patient sees it in their own time.'}
            </AppText>
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              disabled={saving}
              onPress={onClose}
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.cancelPressed]}
            >
              <AppText weight="semibold" tone="primary">
                Cancel
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={startNow ? 'Start now' : saveLabel}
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
                <AppText weight="semibold" style={styles.saveText}>
                  {startNow ? 'Start now' : saveLabel}
                </AppText>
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
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  wheels: { flexDirection: 'row', alignItems: 'center' },
  modes: { flexDirection: 'row', gap: space.xs, justifyContent: 'center' },
  section: { gap: space.xs },
  sectionTitle: { letterSpacing: 0.6 },
  chips: { gap: space.xs, paddingRight: space.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTextOn: { color: colors.textInverse },
  summary: {
    gap: space.xxs,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  summaryError: { backgroundColor: colors.dangerSoft },
  errorText: { color: colors.danger },
  actions: { flexDirection: 'row', gap: space.sm },
  button: {
    flex: 1,
    minHeight: touch.minHeight,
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
