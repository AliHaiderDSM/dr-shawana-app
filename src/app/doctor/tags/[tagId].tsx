import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarCheck } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { STATUS_TONE } from '@/components/doctor/parts';
import { TagDot } from '@/components/doctor/tag-dot';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { StatusBadge } from '@/components/ui/status-badge';
import { useRefresh } from '@/hooks/use-refresh';
import { appointmentNumber, formatDate } from '@/lib/format';
import { colors, radius, space } from '@/theme/tokens';
import { useGetDoctorTagQuery, type TaggedAppointment } from '@/redux/features/doctor';

const VISIT_LABEL: Record<string, string> = { new: 'New visit', followup: 'Follow up' };
const MODE_LABEL: Record<string, string> = { physical: 'In clinic', online: 'Online' };

function AppointmentRow({ item }: { item: TaggedAppointment }) {
  const status = STATUS_TONE[item.status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.patientName}, appointment ${appointmentNumber(item)}`}
      onPress={() =>
        router.push({ pathname: '/doctor/patient/[patientId]', params: { patientId: item.patientId } })
      }
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.flex}>
        <AppText weight="semibold" numberOfLines={1}>
          {item.patientName}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          #{appointmentNumber(item)} · {formatDate(item.date)} ·{' '}
          {VISIT_LABEL[item.visitType] ?? item.visitType} · {MODE_LABEL[item.mode] ?? item.mode}
        </AppText>
      </View>
      {status ? <StatusBadge label={status.label} tone={status.tone} /> : null}
    </Pressable>
  );
}

export default function DoctorTagScreen() {
  const { tagId, name } = useLocalSearchParams<{ tagId: string; name?: string }>();
  const tag = useGetDoctorTagQuery(tagId);
  const { refreshing, onRefresh } = useRefresh(tag.refetch);
  const title = tag.data?.name ?? name ?? 'Tag';
  const list = tag.data?.appointments ?? [];

  return (
    <Screen edges={['left', 'right']} refreshing={refreshing} onRefresh={onRefresh}>
      <Stack.Screen options={{ title }} />
      <View style={styles.head}>
        <View style={styles.titleRow}>
          {tag.data ? <TagDot color={tag.data.color} size={14} /> : null}
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
        </View>
        {tag.data ? (
          <AppText variant="caption" tone="muted">
            {tag.data.appointmentCount} appointment{tag.data.appointmentCount === 1 ? '' : 's'}
          </AppText>
        ) : null}
      </View>

      {tag.isLoading ? (
        <CardSkeleton count={4} />
      ) : tag.isError && !tag.data ? (
        <ErrorState error={tag.error} onRetry={tag.refetch} retrying={tag.isFetching} />
      ) : list.length ? (
        <View style={styles.list}>
          {list.map((item) => (
            <AppointmentRow key={item.id} item={item} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={CalendarCheck}
          title="No appointments in this tag"
          message="Appointments are added to a tag from the dashboard consultation page."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: space.xxs },
  head: { paddingTop: space.md, gap: space.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  list: { gap: space.md, paddingTop: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.surfaceMuted },
});
