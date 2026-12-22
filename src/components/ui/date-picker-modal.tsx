import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, icon, radius, space, touch } from '@/theme/tokens';
import { AppText } from './app-text';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');
const monthOf = (date: string) => date.slice(0, 7);

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y ?? 2000, (m ?? 1) - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

function daysOf(month: string) {
  const [y, m] = month.split('-').map(Number);
  const year = y ?? 2000;
  const index = (m ?? 1) - 1;
  const lead = (new Date(year, index, 1).getDay() + 6) % 7;
  const count = new Date(year, index + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function DatePickerModal({
  visible,
  title,
  value,
  min,
  saving = false,
  onSave,
  onClose,
}: {
  visible: boolean;
  title: string;
  value: string;
  min?: string;
  saving?: boolean;
  onSave: (date: string) => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState(value);
  const [month, setMonth] = useState(monthOf(value));
  const [y, m] = month.split('-').map(Number);
  const earliestMonth = min ? monthOf(min) : null;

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
          <View style={styles.monthBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              disabled={Boolean(earliestMonth && month <= earliestMonth)}
              onPress={() => setMonth(shiftMonth(month, -1))}
              style={[styles.arrow, earliestMonth && month <= earliestMonth ? styles.off : null]}
            >
              <ChevronLeft size={icon.md} color={colors.primary} />
            </Pressable>
            <AppText weight="bold" style={styles.monthTitle} center>
              {MONTHS[(m ?? 1) - 1]} {y}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={() => setMonth(shiftMonth(month, 1))}
              style={styles.arrow}
            >
              <ChevronRight size={icon.md} color={colors.primary} />
            </Pressable>
          </View>
          <View style={styles.week}>
            {WEEKDAYS.map((d) => (
              <AppText key={d} variant="caption" weight="semibold" tone="muted" style={styles.weekday}>
                {d}
              </AppText>
            ))}
          </View>
          <View style={styles.grid}>
            {daysOf(month).map((date, i) => {
              if (!date) return <View key={`empty-${i}`} style={styles.cell} />;
              const disabled = Boolean(min && date < min);
              const selected = date === chosen;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={`${Number(date.slice(8))} ${MONTHS[(m ?? 1) - 1]} ${y}`}
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled}
                  onPress={() => setChosen(date)}
                  style={styles.cell}
                >
                  <View style={[styles.day, selected && styles.daySelected]}>
                    <AppText
                      variant="label"
                      weight={selected ? 'bold' : 'semibold'}
                      tone={disabled ? 'muted' : undefined}
                      style={[selected && styles.dayTextSelected, disabled && styles.off]}
                    >
                      {Number(date.slice(8))}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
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
              accessibilityLabel="Save date"
              accessibilityState={{ busy: saving, disabled: chosen === value }}
              disabled={saving || chosen === value}
              onPress={() => onSave(chosen)}
              style={({ pressed }) => [
                styles.button,
                styles.save,
                (pressed || chosen === value) && styles.savePressed,
              ]}
            >
              {saving ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <AppText weight="semibold" style={styles.saveText}>
                  Save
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
    maxWidth: 400,
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  monthBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  monthTitle: { flex: 1 },
  arrow: {
    width: touch.iconButton,
    height: touch.iconButton,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  off: { opacity: 0.35 },
  week: { flexDirection: 'row', paddingTop: space.xs },
  weekday: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: space.xxs },
  day: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: { backgroundColor: colors.primary },
  dayTextSelected: { color: colors.textInverse },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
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
