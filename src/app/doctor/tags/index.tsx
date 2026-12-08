import { router } from 'expo-router';
import { ChevronRight, Tags } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { TagDot } from '@/components/doctor/tag-dot';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/app-text';
import { useRefresh } from '@/hooks/use-refresh';
import { colors, icon, radius, space, touch } from '@/theme/tokens';
import { useGetDoctorTagsQuery, type DoctorTag } from '@/redux/features/doctor';

function TagRow({ tag, onPress }: { tag: DoctorTag; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tag.name}, ${tag.appointmentCount} appointment${tag.appointmentCount === 1 ? '' : 's'}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowIcon}>
        <TagDot color={tag.color} size={16} />
      </View>
      <View style={styles.flex}>
        <AppText weight="semibold" numberOfLines={1}>
          {tag.name}
        </AppText>
        <AppText variant="caption" tone="muted">
          {tag.appointmentCount} appointment{tag.appointmentCount === 1 ? '' : 's'}
        </AppText>
      </View>
      <ChevronRight size={icon.md} color={colors.textMuted} />
    </Pressable>
  );
}

export default function DoctorTagsScreen() {
  const tags = useGetDoctorTagsQuery();
  const { refreshing, onRefresh } = useRefresh(tags.refetch);
  const list = tags.data ?? [];

  return (
    <Screen edges={['left', 'right']} refreshing={refreshing} onRefresh={onRefresh}>
      {tags.isLoading ? (
        <CardSkeleton count={4} />
      ) : tags.isError && !tags.data ? (
        <ErrorState error={tags.error} onRetry={tags.refetch} retrying={tags.isFetching} />
      ) : list.length ? (
        <View style={styles.list}>
          {list.map((tag) => (
            <TagRow
              key={tag.id}
              tag={tag}
              onPress={() =>
                router.push({ pathname: '/doctor/tags/[tagId]', params: { tagId: tag.id, name: tag.name } })
              }
            />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={Tags}
          title="No tags yet"
          message="Tags are created on the dashboard. Appointments grouped under a tag will show here."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: space.xxs },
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
  rowIcon: {
    width: touch.iconButton,
    height: touch.iconButton,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
