import { Check, Pencil, Plus, Tags, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { TagDot } from '@/components/doctor/tag-dot';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { errorMessage } from '@/lib/errors';
import { colors, fontSize, icon, radius, space, touch } from '@/theme/tokens';
import {
  useAddDoctorPatientTagMutation,
  useGetDoctorPatientTagsQuery,
  useRemoveDoctorPatientTagMutation,
  useUpdateDoctorTagMutation,
  type DoctorPatientTag,
} from '@/redux/features/doctor';

const TAG_COLORS = [
  '#2563eb',
  '#16a34a',
  '#db2777',
  '#9333ea',
  '#ea580c',
  '#0d9488',
  '#ca8a04',
  '#dc2626',
  '#0891b2',
  '#4f46e5',
  '#65a30d',
  '#7c3aed',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#64748b',
];

function EditTagModal({ tag, onClose }: { tag: DoctorPatientTag; onClose: () => void }) {
  const [update, updating] = useUpdateDoctorTagMutation();
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    update({ tagId: tag.id, name: trimmed, color })
      .unwrap()
      .then(onClose)
      .catch((error) => Alert.alert('Could not update tag', errorMessage(error)));
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
        <View style={styles.modalCard} accessibilityViewIsModal>
          <AppText variant="subheading">Edit list</AppText>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="List name"
            placeholderTextColor={colors.textMuted}
            maxLength={100}
            autoFocus
            style={styles.input}
          />
          <View style={styles.swatches}>
            {TAG_COLORS.map((c) => {
              const on = c.toLowerCase() === color.toLowerCase();
              return (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Colour ${c}`}
                  accessibilityState={{ selected: on }}
                  onPress={() => setColor(c)}
                  style={[styles.swatch, { backgroundColor: c }, on && styles.swatchOn]}
                >
                  {on ? <Check size={16} color={colors.textInverse} /> : null}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.modalActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              disabled={updating.isLoading}
              onPress={onClose}
              style={({ pressed }) => [styles.modalBtn, styles.cancel, pressed && styles.pressed]}
            >
              <AppText weight="semibold" tone="primary">
                Cancel
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save"
              disabled={!name.trim() || updating.isLoading}
              onPress={save}
              style={({ pressed }) => [
                styles.modalBtn,
                styles.save,
                (!name.trim() || updating.isLoading) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {updating.isLoading ? (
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

export function PatientTags({ patientId }: { patientId: string }) {
  const tags = useGetDoctorPatientTagsQuery(patientId);
  const [add, adding] = useAddDoctorPatientTagMutation();
  const [remove, removing] = useRemoveDoctorPatientTagMutation();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<DoctorPatientTag | null>(null);
  const busy = adding.isLoading || removing.isLoading;

  const list = tags.data ?? [];
  const mine = list.filter((t) => t.hasPatient);

  const fail = (error: unknown) => Alert.alert('Could not update tags', errorMessage(error));

  const toggle = (tag: DoctorPatientTag) => {
    const run = tag.hasPatient
      ? remove({ patientId, tagId: tag.id }).unwrap()
      : add({ patientId, tagId: tag.id }).unwrap();
    run.catch(fail);
  };

  const addByName = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    add({ patientId, name: trimmed })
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${tag.name}`}
                hitSlop={8}
                disabled={busy}
                onPress={() => setEditing(tag)}
                style={styles.editBtn}
              >
                <Pencil size={16} color={colors.textMuted} />
              </Pressable>
              <View style={[styles.check, tag.hasPatient && styles.checkOn]}>
                {tag.hasPatient ? <Check size={14} color={colors.textInverse} /> : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <EmptyState icon={Tags} title="No lists" message="Create a new list to group this patient." />
      )}

      {editing ? (
        <EditTagModal key={editing.id} tag={editing} onClose={() => setEditing(null)} />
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
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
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
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
    backgroundColor: colors.overlay,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOn: { borderWidth: 2, borderColor: colors.text },
  modalActions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  modalBtn: {
    flex: 1,
    minHeight: touch.minHeight,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  save: { backgroundColor: colors.primary },
  saveText: { color: colors.textInverse },
});
