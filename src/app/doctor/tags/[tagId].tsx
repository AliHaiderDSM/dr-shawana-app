import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Users } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { TagDot } from '@/components/doctor/tag-dot';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { useRefresh } from '@/hooks/use-refresh';
import { formatDate } from '@/lib/format';
import { colors, icon, radius, space } from '@/theme/tokens';
import { useGetDoctorTagQuery, type TaggedPatient } from '@/redux/features/doctor';

function PatientRow({ item }: { item: TaggedPatient }) {
  const meta = [
    item.city,
    `${item.visits} visit${item.visits === 1 ? '' : 's'}`,
    item.lastVisit ? `Last ${formatDate(item.lastVisit)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${item.visits} visit${item.visits === 1 ? '' : 's'}`}
      onPress={() =>
        router.push({ pathname: '/doctor/patient/[patientId]', params: { patientId: item.id } })
      }
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.flex}>
        <AppText weight="semibold" numberOfLines={1}>
          {item.name}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {meta}
        </AppText>
      </View>
      <ChevronRight size={icon.md} color={colors.textMuted} />
    </Pressable>
  );
}

export default function DoctorTagScreen() {
  const { tagId, name } = useLocalSearchParams<{ tagId: string; name?: string }>();
  const tag = useGetDoctorTagQuery(tagId);
  const { refreshing, onRefresh } = useRefresh(tag.refetch);
  const title = tag.data?.name ?? name ?? 'Tag';
  const list = tag.data?.patients ?? [];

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
            {tag.data.patientCount} patient{tag.data.patientCount === 1 ? '' : 's'}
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
            <PatientRow key={item.id} item={item} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={Users}
          title="No patients in this tag"
          message="Patients are added to a tag from the dashboard consultation page."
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
