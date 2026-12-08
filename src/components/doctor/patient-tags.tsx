import { Check, Plus, Tags, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { TagDot } from '@/components/doctor/tag-dot';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { errorMessage } from '@/lib/errors';
import { TAG_SUGGESTIONS } from '@/lib/tag-suggestions';
import { colors, fontSize, icon, radius, space, touch } from '@/theme/tokens';
import {
  useAddDoctorPatientTagMutation,
  useGetDoctorPatientTagsQuery,
  useRemoveDoctorPatientTagMutation,
  type DoctorPatientTag,
} from '@/redux/features/doctor';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function PatientTags({ patientId }: { patientId: string }) {
  const tags = useGetDoctorPatientTagsQuery(patientId);
  const [add, adding] = useAddDoctorPatientTagMutation();
  const [remove, removing] = useRemoveDoctorPatientTagMutation();
  const [name, setName] = useState('');
  const busy = adding.isLoading || removing.isLoading;

  const list = tags.data ?? [];
  const mine = list.filter((t) => t.hasPatient);
  const suggestions = TAG_SUGGESTIONS.filter((s) => !list.some((t) => sameName(t.name, s.name)));

  const fail = (error: unknown) => Alert.alert('Could not update tags', errorMessage(error));

  const toggle = (tag: DoctorPatientTag) => {
    const run = tag.hasPatient
      ? remove({ patientId, tagId: tag.id }).unwrap()
      : add({ patientId, tagId: tag.id }).unwrap();
    run.catch(fail);
  };

  const addByName = (value: string, color?: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    add({ patientId, name: trimmed, ...(color ? { color } : {}) })
      .unwrap()
      .then(() => setName(''))
      .catch(fail);
  };

  if (tags.isLoading) return <CardSkeleton count={3} />;
  if (tags.isError && !tags.data)
    return <ErrorState error={tags.error} onRetry={tags.refetch} retrying={tags.isFetching} />;

  return (
    <View style={styles.root}>
      {mine.length ? (
        <View style={styles.chips}>
          {mine.map((tag) => (
            <View key={tag.id} style={styles.chip}>
              <TagDot color={tag.color} size={10} />
              <AppText variant="label" numberOfLines={1}>
                {tag.name}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove from ${tag.name}`}
                disabled={busy}
                hitSlop={8}
                onPress={() => remove({ patientId, tagId: tag.id }).unwrap().catch(fail)}
              >
                <X size={14} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        <AppText variant="label" tone="muted">
          This patient is not in any list yet. Pick a list below.
        </AppText>
      )}

      <View style={styles.createRow}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Create a new list"
          placeholderTextColor={colors.textMuted}
          maxLength={100}
          returnKeyType="done"
          onSubmitEditing={() => addByName(name)}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create list"
          disabled={!name.trim() || busy}
          onPress={() => addByName(name)}
          style={({ pressed }) => [
            styles.createBtn,
            (!name.trim() || busy) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {adding.isLoading ? (
            <ActivityIndicator color={colors.textInverse} />
          ) : (
            <Plus size={icon.sm} color={colors.textInverse} />
          )}
        </Pressable>
      </View>

      {list.length ? (
        <View style={styles.section}>
          <AppText variant="caption" tone="muted" style={styles.heading}>
            YOUR LISTS
          </AppText>
          {list.map((tag) => (
            <Pressable
              key={tag.id}
              accessibilityRole="button"
              accessibilityState={{ checked: Boolean(tag.hasPatient) }}
              disabled={busy}
              onPress={() => toggle(tag)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <TagDot color={tag.color} size={14} />
              <AppText style={styles.flex} numberOfLines={1}>
                {tag.name}
              </AppText>
              <AppText variant="caption" tone="muted">
                {tag.patientCount}
              </AppText>
              <View style={[styles.check, tag.hasPatient && styles.checkOn]}>
                {tag.hasPatient ? <Check size={14} color={colors.textInverse} /> : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {suggestions.length ? (
        <View style={styles.section}>
          <AppText variant="caption" tone="muted" style={styles.heading}>
            SUGGESTIONS
          </AppText>
          {suggestions.map((s) => (
            <Pressable
              key={s.name}
              accessibilityRole="button"
              accessibilityLabel={`Add to ${s.name}`}
              disabled={busy}
              onPress={() => addByName(s.name, s.color)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <TagDot color={s.color} size={14} />
              <AppText style={styles.flex} numberOfLines={1}>
                {s.name}
              </AppText>
              <Plus size={icon.sm} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {!list.length && !suggestions.length ? (
        <EmptyState icon={Tags} title="No lists" message="Create a new list to group this patient." />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.xxs,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  createRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    flex: 1,
    minHeight: touch.minHeight,
    paddingHorizontal: space.md,
    fontSize: fontSize.md,
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  createBtn: {
    width: touch.minHeight,
    height: touch.minHeight,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
  section: { gap: space.xxs },
  heading: { letterSpacing: 0.6, marginBottom: space.xxs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.surfaceMuted },
  check: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
