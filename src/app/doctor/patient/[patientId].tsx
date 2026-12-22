import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileImage,
  FileText,
  FlaskConical,
  FolderHeart,
  GraduationCap,
  Monitor,
  MessageCircle,
  NotebookPen,
  Pencil,
  Pill,
  Plus,
  Ruler,
  Scale,
  Smartphone,
  Stethoscope,
  Tags,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { openChatWith } from '@/components/doctor/open-chat';
import { Initials } from '@/components/doctor/parts';
import { PatientTags } from '@/components/doctor/patient-tags';
import { BloodWorkView } from '@/components/doctor/blood-work';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { HowToUseBox, PrescriptionHeading, PrescriptionSections } from '@/components/prescription-sections';
import { DOCUMENT_TYPE_LABELS } from '@/lib/document-types';
import { groupHowToUse } from '@/lib/prescription-blocks';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { DatePickerModal } from '@/components/ui/date-picker-modal';
import { RichTextView } from '@/components/ui/rich-text-view';
import { Screen } from '@/components/ui/screen';
import { StatusBadge } from '@/components/ui/status-badge';
import { useRefresh } from '@/hooks/use-refresh';
import { errorMessage } from '@/lib/errors';
import { appointmentNumber, formatDate, formatDateTime, formatDay, initials } from '@/lib/format';
import { canPreview, useDocumentViewer } from '@/components/document-viewer';
import { groupRecords, type RecordUploader } from '@/lib/record-groups';
import { htmlToMarkup } from '@/lib/rich-text';
import { colors, icon, radius, shadow, space, touch } from '@/theme/tokens';
import {
  EDUCATIONAL_RESOURCE_FIELDS,
  type BloodWork,
  type FollowupChange,
  type EducationalResourceKey,
  type EducationalResourceValues,
  type PlanItem,
  type PatientFile,
  type YesNo,
  useGetDoctorPatientFileQuery,
  useGetDoctorPatientTagsQuery,
  useLazyGetDoctorRecordUrlQuery,
  useOpenDoctorChatMutation,
  useSaveDoctorEducationalResourcesMutation,
  useSaveDoctorFollowUpMutation,
} from '@/redux/features/doctor';

type Tab = 'visits' | 'records' | 'tags';

const TABS: { key: Tab; label: string; icon: typeof Pill }[] = [
  { key: 'visits', label: 'Visits', icon: CalendarDays },
  { key: 'records', label: 'Medical records', icon: FolderHeart },
  { key: 'tags', label: 'Tags', icon: Tags },
];

const openRemarks = (consultationId: string, patientId: string) =>
  router.push({ pathname: '/doctor/remarks/[consultationId]', params: { consultationId, patientId } });

const hasPlan = (html: string | null) => Boolean(htmlToMarkup(html).trim());

type PlanFocus = 'plan' | 'medicines' | 'blood_work';

const openTreatmentPlan = (planId: string, patientId: string, focus: PlanFocus) =>
  router.push({ pathname: '/doctor/treatment-plan/[planId]', params: { planId, patientId, focus } });

type PlanEntry = {
  key: string;
  date: string;
  html: string | null;
  items: PlanItem[];
  doctor: string | null;
  branch?: string | null;
  title: string;
  edit: (() => void) | null;
};

function PlanItemList({ items }: { items: PlanItem[] }) {
  return (
    <View style={styles.gap}>
      <PlanItemRows items={items} />
      <HowToUseBox lines={groupHowToUse(items)} />
    </View>
  );
}

function PlanItemRows({ items }: { items: PlanItem[] }) {
  return (
    <View style={styles.gap}>
      {items.map((item) => (
        <View key={item.catalogItemId} style={styles.planItem}>
          <View style={styles.dotSmall} />
          <AppText variant="label" style={styles.flex}>
            <AppText variant="label" weight="semibold">
              {item.name}
            </AppText>
            {item.dose ? ` — ${item.dose}` : ''}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function textEntries(file: PatientFile): PlanEntry[] {
  return (file.plans ?? [])
    .filter((t) => hasPlan(t.plan))
    .map((t) => ({
      key: `plan-${t.id}`,
      date: t.date,
      html: t.plan,
      items: [],
      doctor: t.doctor,
      branch: t.branch,
      title: 'Plan of treatment',
      edit: t.editable ? () => openTreatmentPlan(t.id, file.patient.id, 'plan') : null,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function itemEntries(file: PatientFile, kind: PlanItem['kind'], focus: PlanFocus, title: string) {
  return (file.plans ?? [])
    .map((t) => ({ plan: t, items: (t.items ?? []).filter((i) => i.kind === kind) }))
    .filter(({ items }) => items.length > 0)
    .map(({ plan, items }) => ({
      key: `${kind}-${plan.id}`,
      date: plan.date,
      html: null,
      items,
      doctor: plan.doctor,
      branch: plan.branch,
      title,
      edit: plan.editable ? () => openTreatmentPlan(plan.id, file.patient.id, focus) : null,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function planSections(file: PatientFile) {
  return [
    { focus: 'plan' as const, title: 'Plan of treatment', icon: NotebookPen, entries: textEntries(file) },
    {
      focus: 'medicines' as const,
      title: 'Medicines',
      icon: Pill,
      entries: itemEntries(file, 'medicine', 'medicines', 'Medicines'),
    },
    {
      focus: 'blood_work' as const,
      title: 'Blood work',
      icon: FlaskConical,
      entries: itemEntries(file, 'blood_work', 'blood_work', 'Blood work'),
    },
  ];
}

const planCount = (file: PatientFile) =>
  planSections(file).reduce((sum, section) => sum + section.entries.length, 0);

function Segment<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { key: T; label: string; icon: typeof Pill; count: number }[];
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const on = value === o.key;
        const Icon = o.icon;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${o.label}, ${o.count}`}
            onPress={() => onChange(o.key)}
            style={[styles.segmentItem, on && styles.segmentOn]}
          >
            <Icon size={icon.sm} color={on ? colors.primary : colors.textMuted} />
            <AppText variant="label" weight="semibold" tone={on ? 'primary' : 'muted'} numberOfLines={1}>
              {o.label}
            </AppText>
            <AppText variant="caption" weight="bold" tone={on ? 'primary' : 'muted'}>
              {o.count}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Entry({ date, last, children }: { date: string; last: boolean; children: ReactNode }) {
  return (
    <View style={styles.entry}>
      <View style={styles.rail}>
        <View style={styles.dot} />
        {last ? null : <View style={styles.line} />}
      </View>
      <View style={styles.flex}>
        <AppText variant="caption" weight="semibold" tone="primary" style={styles.date}>
          {formatDay(date)}
        </AppText>
        <View style={styles.card}>{children}</View>
      </View>
    </View>
  );
}

function Source({ doctor, branch, verb }: { doctor: string | null; branch?: string | null; verb: string }) {
  return (
    <View style={styles.source}>
      <View style={styles.sourceItem}>
        <Stethoscope size={icon.sm} color={colors.textMuted} />
        <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
          {verb} {doctor ?? 'a doctor'}
        </AppText>
      </View>
      {branch ? (
        <View style={styles.sourceItem}>
          <Building2 size={icon.sm} color={colors.textMuted} />
          <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
            {branch} branch
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function Prescriptions({ file }: { file: PatientFile }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!file.prescriptions.length)
    return (
      <EmptyState
        icon={Pill}
        title="No prescriptions"
        message="Prescriptions written for this patient show here."
      />
    );
  return (
    <>
      {file.prescriptions.map((p, index) => {
        const expanded = open === p.id;
        const remark = p.consultationId
          ? file.remarks.find((r) => r.consultationId === p.consultationId)
          : undefined;
        return (
          <Entry key={p.id} date={p.date} last={index === file.prescriptions.length - 1}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`Prescription ${p.prescriptionNo}`}
              onPress={() => setOpen(expanded ? null : p.id)}
              style={styles.gap}
            >
              <View style={styles.between}>
                <AppText weight="semibold" tone="primary">
                  Prescription #{p.prescriptionNo}
                </AppText>
                <View style={styles.toggle}>
                  <AppText variant="caption" tone="primary" weight="semibold">
                    {expanded ? 'Hide' : `${p.items.length} items`}
                  </AppText>
                  {expanded ? (
                    <ChevronUp size={icon.sm} color={colors.primary} />
                  ) : (
                    <ChevronDown size={icon.sm} color={colors.primary} />
                  )}
                </View>
              </View>
              {!expanded && p.diagnosis?.trim() ? (
                <AppText variant="label" numberOfLines={2}>
                  <AppText variant="label" weight="semibold">
                    Diagnosis:{' '}
                  </AppText>
                  {p.diagnosis.trim()}
                </AppText>
              ) : null}
              <Source verb="Prescribed by" doctor={p.doctor} branch={p.branch} />
              {p.followupDate ? (
                <AppText variant="caption" tone="muted">
                  Follow up {formatDate(p.followupDate)}
                </AppText>
              ) : null}
              <FollowupChangeNote change={p.followupChange} />
              {!expanded && remark?.remarks ? (
                <View style={styles.remarkTag}>
                  <ClipboardList size={12} color={colors.primary} />
                  <AppText variant="caption" tone="primary" weight="semibold">
                    Clinical remarks added
                  </AppText>
                </View>
              ) : null}
            </Pressable>
            {expanded ? (
              <View style={styles.items}>
                {p.diagnosis?.trim() ? (
                  <View style={styles.gap}>
                    <PrescriptionHeading title="Diagnosis" />
                    <AppText selectable>{p.diagnosis.trim()}</AppText>
                  </View>
                ) : null}
                <PrescriptionSections items={p.items} notes={p.notes} />
                {hasPlan(p.planTreatment) || p.followupDate ? (
                  <View style={styles.gap}>
                    <PrescriptionHeading title="Plan of treatment" />
                    {hasPlan(p.planTreatment) ? <RichTextView html={p.planTreatment} /> : null}
                    {p.followupDate ? (
                      <AppText variant="label">
                        <AppText variant="label" weight="semibold">
                          Follow up date:{' '}
                        </AppText>
                        {formatDate(p.followupDate)}
                      </AppText>
                    ) : null}
                  </View>
                ) : null}
                {remark ? (
                  <View style={styles.remarkBox}>
                    <View style={styles.between}>
                      <AppText variant="caption" weight="semibold" tone="muted">
                        CLINICAL REMARKS
                      </AppText>
                      {remark.editable && remark.remarks ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Edit clinical remarks"
                          hitSlop={8}
                          onPress={() => openRemarks(remark.consultationId, file.patient.id)}
                          style={styles.pencil}
                        >
                          <Pencil size={icon.sm} color={colors.primary} />
                        </Pressable>
                      ) : null}
                    </View>
                    {remark.remarks ? (
                      <RichTextView html={remark.remarks} />
                    ) : (
                      <AppText variant="label" tone="muted">
                        No clinical remarks for this visit yet.
                      </AppText>
                    )}
                    {remark.editable && !remark.remarks ? (
                      <Button
                        label="Write clinical remarks"
                        icon={Pencil}
                        variant="secondary"
                        onPress={() => openRemarks(remark.consultationId, file.patient.id)}
                      />
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </Entry>
        );
      })}
    </>
  );
}

const EMPTY_PLAN_TEXT: Record<PlanFocus, string> = {
  plan: 'No plan of treatment yet.',
  medicines: 'No medicines added yet.',
  blood_work: 'No blood tests added yet.',
};

function FollowupChangeNote({ change }: { change: FollowupChange | null | undefined }) {
  if (!change) return null;
  const fromApp = change.via === 'app';
  const Icon = fromApp ? Smartphone : Monitor;
  return (
    <View style={styles.sourceItem}>
      <Icon size={icon.sm} color={colors.textMuted} />
      <AppText variant="caption" tone="muted" style={styles.flex}>
        {[fromApp ? 'Changed in the app' : 'Changed on the dashboard', change.by, formatDateTime(change.at)]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
    </View>
  );
}

function FollowUpDate({ file }: { file: PatientFile }) {
  const latest = file.prescriptions[0];
  const [picking, setPicking] = useState(false);
  const [save, saveState] = useSaveDoctorFollowUpMutation();
  if (!latest) return null;

  const change = async (followupDate: string) => {
    try {
      await save({ prescriptionId: latest.id, patientId: file.patient.id, followupDate }).unwrap();
      setPicking(false);
    } catch (error) {
      Alert.alert('Not saved', errorMessage(error));
    }
  };

  return (
    <View style={[styles.planSection, styles.planPanel]}>
      <View style={styles.between}>
        <View style={styles.sectionTitle}>
          <CalendarClock size={icon.md} color={colors.primary} />
          <AppText weight="semibold" accessibilityRole="header">
            Follow up date
          </AppText>
        </View>
        {latest.editable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change follow up date"
            onPress={() => setPicking(true)}
            hitSlop={6}
            style={({ pressed }) => [styles.addButton, pressed && styles.addPressed]}
          >
            <Pencil size={icon.sm} color={colors.textInverse} />
            <AppText variant="label" weight="semibold" style={styles.heroText}>
              Change
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.followBody}>
        <AppText variant="subheading" tone={latest.followupDate ? undefined : 'muted'}>
          {latest.followupDate ? formatDate(latest.followupDate) : 'Not set'}
        </AppText>
        <AppText variant="caption" tone="muted">
          From prescription #{latest.prescriptionNo} · {formatDate(latest.date)}
        </AppText>
        <Source verb="Prescribed by" doctor={latest.doctor} branch={latest.branch} />
        <FollowupChangeNote change={latest.followupChange} />
        {latest.editable ? null : (
          <AppText variant="caption" tone="muted">
            Only the doctor who wrote this prescription can change it.
          </AppText>
        )}
      </View>
      {picking ? (
        <DatePickerModal
          visible
          title="Change follow up date"
          value={latest.followupDate ?? latest.date}
          min={latest.date}
          saving={saveState.isLoading}
          onSave={(date) => void change(date)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

function PlanOfTreatment({ file }: { file: PatientFile }) {
  const [open, setOpen] = useState<PlanFocus[]>(['plan']);
  const toggle = (focus: PlanFocus) =>
    setOpen((current) =>
      current.includes(focus) ? current.filter((f) => f !== focus) : [...current, focus],
    );
  return (
    <View style={styles.planSections}>
      <FollowUpDate file={file} />
      {planSections(file).map((section) => {
        const Icon = section.icon;
        const expanded = open.includes(section.focus);
        return (
          <View key={section.focus} style={[styles.planSection, styles.planPanel]}>
            <View style={styles.between}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`${section.title}, ${section.entries.length}`}
                onPress={() => toggle(section.focus)}
                hitSlop={6}
                style={styles.sectionTitle}
              >
                <Icon size={icon.md} color={colors.primary} />
                <AppText weight="semibold" accessibilityRole="header">
                  {section.title}
                </AppText>
                <View style={styles.sectionCount}>
                  <AppText variant="caption" weight="bold" tone="primary">
                    {section.entries.length}
                  </AppText>
                </View>
                {expanded ? (
                  <ChevronUp size={icon.sm} color={colors.textMuted} />
                ) : (
                  <ChevronDown size={icon.sm} color={colors.textMuted} />
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add ${section.title.toLowerCase()}`}
                onPress={() => openTreatmentPlan('new', file.patient.id, section.focus)}
                hitSlop={6}
                style={({ pressed }) => [styles.addButton, pressed && styles.addPressed]}
              >
                <Plus size={icon.sm} color={colors.textInverse} />
                <AppText variant="label" weight="semibold" style={styles.heroText}>
                  Add
                </AppText>
              </Pressable>
            </View>
            {!expanded ? null : section.entries.length ? (
              section.entries.map((entry, index) => (
                <Entry key={entry.key} date={entry.date} last={index === section.entries.length - 1}>
                  <View style={styles.between}>
                    <AppText weight="semibold" tone="primary" style={styles.flex}>
                      {entry.title}
                    </AppText>
                    {entry.edit ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${entry.title}`}
                        hitSlop={8}
                        onPress={entry.edit}
                        style={styles.pencil}
                      >
                        <Pencil size={icon.sm} color={colors.primary} />
                      </Pressable>
                    ) : null}
                  </View>
                  <Source verb="Planned by" doctor={entry.doctor} branch={entry.branch} />
                  {entry.html ? <RichTextView html={entry.html} /> : null}
                  {entry.items.length ? <PlanItemList items={entry.items} /> : null}
                </Entry>
              ))
            ) : (
              <AppText variant="label" tone="muted" style={styles.planEmpty}>
                {EMPTY_PLAN_TEXT[section.focus]}
              </AppText>
            )}
          </View>
        );
      })}
      <EducationalResources file={file} />
    </View>
  );
}

function YesNoToggle({
  value,
  disabled,
  onChange,
}: {
  value: YesNo;
  disabled: boolean;
  onChange: (next: 'yes' | 'no') => void;
}) {
  return (
    <View style={styles.yesNo}>
      {(['yes', 'no'] as const).map((option) => {
        const active = value === option;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled }}
            accessibilityLabel={option === 'yes' ? 'Yes' : 'No'}
            disabled={disabled}
            onPress={() => onChange(option)}
            style={[styles.yesNoButton, active && styles.yesNoActive, disabled && styles.yesNoDisabled]}
          >
            <AppText
              variant="label"
              weight="semibold"
              style={{ color: active ? colors.textInverse : colors.textMuted }}
            >
              {option === 'yes' ? 'Yes' : 'No'}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function EducationalResources({ file }: { file: PatientFile }) {
  const resource = file.educationalResources ?? null;
  const [save, saveState] = useSaveDoctorEducationalResourcesMutation();
  const saving = saveState.isLoading;
  const [values, setValues] = useState<EducationalResourceValues>(
    () =>
      resource?.values ??
      (Object.fromEntries(
        EDUCATIONAL_RESOURCE_FIELDS.map((f) => [f.key, null]),
      ) as EducationalResourceValues),
  );
  const [expanded, setExpanded] = useState(false);

  const set = async (key: EducationalResourceKey, next: 'yes' | 'no') => {
    if (!resource) return;
    const updated = { ...values, [key]: values[key] === next ? null : next };
    setValues(updated);
    try {
      await save({
        consultationId: resource.consultationId,
        patientId: file.patient.id,
        values: updated,
      }).unwrap();
    } catch (error) {
      setValues(values);
      Alert.alert('Could not save', errorMessage(error));
    }
  };

  return (
    <View style={[styles.planSection, styles.planPanel]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel="Educational resources"
        onPress={() => setExpanded((v) => !v)}
        hitSlop={6}
        style={styles.sectionTitle}
      >
        <GraduationCap size={icon.md} color={colors.primary} />
        <AppText weight="semibold" accessibilityRole="header" style={styles.flex}>
          Educational resources
        </AppText>
        {saving ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        {expanded ? (
          <ChevronUp size={icon.sm} color={colors.textMuted} />
        ) : (
          <ChevronDown size={icon.sm} color={colors.textMuted} />
        )}
      </Pressable>
      {!expanded ? null : !resource ? (
        <AppText variant="label" tone="muted" style={styles.planEmpty}>
          Available once a consultation is open for this patient. Open the visit first, then set these here.
        </AppText>
      ) : (
        <View style={styles.eduBody}>
          <AppText variant="caption" tone="muted">
            Saved to visit #{appointmentNumber(resource)} · {formatDate(resource.date)}
          </AppText>
          {EDUCATIONAL_RESOURCE_FIELDS.map((f) => (
            <View key={f.key} style={styles.eduRow}>
              <AppText style={styles.flex}>{f.label}</AppText>
              <YesNoToggle
                value={values[f.key]}
                disabled={saving}
                onChange={(next) => void set(f.key, next)}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Remarks({ file }: { file: PatientFile }) {
  if (!file.remarks.length)
    return (
      <EmptyState
        icon={ClipboardList}
        title="No clinical remarks"
        message="Remarks appear once a consultation for this patient is opened."
      />
    );
  return (
    <>
      {file.remarks.map((r, index) => (
        <Entry key={r.consultationId} date={r.date} last={index === file.remarks.length - 1}>
          <View style={styles.between}>
            <AppText weight="semibold">Visit #{appointmentNumber(r)}</AppText>
            {r.editable ? <StatusBadge label="Yours" tone="primary" /> : null}
          </View>
          <Source verb="Written by" doctor={r.doctor} branch={r.branch} />
          {r.remarks ? (
            <RichTextView html={r.remarks} />
          ) : (
            <AppText variant="label" tone="muted">
              No remarks written yet.
            </AppText>
          )}
          {r.editable ? (
            <Button
              label={r.remarks ? 'Edit remarks' : 'Write remarks'}
              icon={Pencil}
              variant="secondary"
              onPress={() => openRemarks(r.consultationId, file.patient.id)}
            />
          ) : null}
        </Entry>
      ))}
    </>
  );
}

function uploaderLabel(r: { uploadedByPatient: boolean; uploadedBy: RecordUploader }) {
  const u = r.uploadedBy;
  if (u?.by === 'patient' || (!u && r.uploadedByPatient)) return 'By the patient';
  if (u?.by === 'doctor') return u.name ? `By Dr. ${u.name}` : 'By the doctor';
  if (u?.name) return `By ${u.name}`;
  return 'By the clinic';
}

function RecordFiles({ file }: { file: PatientFile }) {
  const [getUrl] = useLazyGetDoctorRecordUrlQuery();
  const { view } = useDocumentViewer();
  const [opening, setOpening] = useState<string | null>(null);
  const open = async (f: { id: string; name: string; contentType: string }) => {
    if (opening) return;
    setOpening(f.id);
    try {
      const { url } = await getUrl({ patientId: file.patient.id, fileId: f.id }).unwrap();
      if (canPreview(f.contentType)) {
        view({ id: f.id, url, name: f.name, contentType: f.contentType });
      } else {
        await WebBrowser.openBrowserAsync(url, {
          toolbarColor: colors.surface,
          controlsColor: colors.primary,
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        });
      }
    } catch (error) {
      Alert.alert('Could not open the file', errorMessage(error));
    } finally {
      setOpening(null);
    }
  };
  if (!file.records.length)
    return (
      <EmptyState
        icon={FolderHeart}
        title="No medical records"
        message="Reports and scans of this patient show here."
      />
    );
  const groups = groupRecords(file.records);
  return (
    <>
      {groups.map((r, index) => (
        <Entry key={r.key} date={r.date} last={index === groups.length - 1}>
          <View style={styles.between}>
            <StatusBadge
              label={DOCUMENT_TYPE_LABELS[r.type]}
              tone={r.type === 'imaging' ? 'info' : 'primary'}
            />
            <AppText variant="caption" tone="muted">
              {r.files.length} file{r.files.length === 1 ? '' : 's'} · {uploaderLabel(r)}
            </AppText>
          </View>
          {r.branch ? (
            <View style={styles.branchRow}>
              <Building2 size={icon.sm} color={colors.textMuted} />
              <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
                {r.branch} branch
              </AppText>
            </View>
          ) : null}
          {r.notes.map((note) => (
            <AppText key={note} variant="label">
              {note}
            </AppText>
          ))}
          {r.files.map((f) => {
            const Icon = f.contentType.startsWith('image/') ? FileImage : FileText;
            return (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${f.name}`}
                onPress={() => void open(f)}
                style={({ pressed }) => [styles.file, pressed && styles.filePressed]}
              >
                {opening === f.id ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Icon size={icon.md} color={colors.primary} />
                )}
                <AppText variant="label" numberOfLines={2} style={styles.flex}>
                  {f.name}
                </AppText>
              </Pressable>
            );
          })}
        </Entry>
      ))}
    </>
  );
}

type VisitsView = 'plan' | 'prescriptions' | 'remarks';

function Visits({ file }: { file: PatientFile }) {
  const [view, setView] = useState<VisitsView>('plan');
  const planned = planCount(file);
  return (
    <View style={styles.records}>
      <Segment
        value={view}
        onChange={setView}
        options={[
          { key: 'plan', label: 'Plan', icon: NotebookPen, count: planned },
          { key: 'prescriptions', label: 'Prescriptions', icon: Pill, count: file.prescriptions.length },
          { key: 'remarks', label: 'Remarks', icon: ClipboardList, count: file.remarks.length },
        ]}
      />
      {view === 'plan' ? <PlanOfTreatment file={file} /> : null}
      {view === 'prescriptions' ? <Prescriptions file={file} /> : null}
      {view === 'remarks' ? <Remarks file={file} /> : null}
    </View>
  );
}

const NO_BLOOD_WORK: BloodWork = { dates: [], tests: [] };

function Records({ file }: { file: PatientFile }) {
  const blood = file.bloodWork ?? NO_BLOOD_WORK;
  const fileCount = file.records.reduce((sum, r) => sum + r.files.length, 0);
  return (
    <View style={styles.records}>
      <View style={styles.sectionHead}>
        <FlaskConical size={icon.md} color={colors.primary} />
        <AppText weight="semibold" style={styles.flex}>
          Blood work
        </AppText>
        <AppText variant="caption" tone="muted">
          {blood.dates.length} test date{blood.dates.length === 1 ? '' : 's'}
        </AppText>
      </View>
      <BloodWorkView data={blood} />
      <View style={styles.sectionHead}>
        <FileText size={icon.md} color={colors.primary} />
        <AppText weight="semibold" style={styles.flex}>
          Files
        </AppText>
        <AppText variant="caption" tone="muted">
          {fileCount} file{fileCount === 1 ? '' : 's'}
        </AppText>
      </View>
      <RecordFiles file={file} />
    </View>
  );
}

export default function DoctorPatientFileScreen() {
  const {
    patientId = '',
    from,
    tab: tabParam,
  } = useLocalSearchParams<{
    patientId: string;
    from?: string;
    tab?: string;
  }>();
  const fromChat = from === 'chat';
  const file = useGetDoctorPatientFileQuery(patientId, { skip: !patientId, refetchOnMountOrArgChange: true });
  const patientTags = useGetDoctorPatientTagsQuery(patientId, { skip: !patientId });
  const [openChat, openState] = useOpenDoctorChatMutation();
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.key === tabParam) ? (tabParam as Tab) : 'visits');
  const { refreshing, onRefresh } = useRefresh(file.refetch);
  const f = file.data;

  if (file.isLoading)
    return (
      <Screen>
        <CardSkeleton count={3} />
      </Screen>
    );
  if (!f)
    return (
      <Screen>
        <ErrorState error={file.error} onRetry={file.refetch} retrying={file.isFetching} />
      </Screen>
    );

  const p = f.patient;
  const counts: Record<Tab, number> = {
    visits: f.prescriptions.length,
    records: f.records.reduce((sum, r) => sum + r.files.length, 0),
    tags: (patientTags.data ?? []).filter((t) => t.hasPatient).length,
  };

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {fromChat ? (
        <Stack.Screen
          options={{
            headerTitle: () => (
              <View style={styles.headerTitle}>
                <AppText weight="semibold" numberOfLines={1} style={styles.headerName}>
                  {p.name}
                </AppText>
                {p.patientNo ? (
                  <AppText variant="caption" style={styles.headerId}>
                    patient-id# {p.patientNo}
                  </AppText>
                ) : null}
              </View>
            ),
          }}
        />
      ) : null}
      {fromChat ? null : (
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Initials text={initials(p.name)} size={56} />
            <View style={styles.flex}>
              <AppText variant="heading" numberOfLines={2} style={styles.heroText}>
                {p.name}
              </AppText>
              <AppText variant="caption" style={styles.heroMuted}>
                {[
                  p.patientNo ? `patient-id# ${p.patientNo}` : null,
                  p.phone,
                  p.age !== null ? `${p.age} years` : null,
                  p.city,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
          </View>
          {p.weightKg || p.heightCm ? (
            <View style={styles.vitals}>
              {p.weightKg ? (
                <View style={styles.vital}>
                  <Scale size={icon.sm} color={colors.textInverse} />
                  <AppText variant="caption" weight="semibold" style={styles.heroText}>
                    {Number(p.weightKg)} kg
                  </AppText>
                </View>
              ) : null}
              {p.heightCm ? (
                <View style={styles.vital}>
                  <Ruler size={icon.sm} color={colors.textInverse} />
                  <AppText variant="caption" weight="semibold" style={styles.heroText}>
                    {Number(p.heightCm)} cm
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={styles.ctaRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Message ${p.name}`}
              disabled={openState.isLoading}
              onPress={() =>
                void openChatWith({ id: p.id, name: p.name, conversationId: f.conversationId }, (id) =>
                  openChat(id).unwrap(),
                )
              }
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
            >
              {openState.isLoading ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <MessageCircle size={icon.md} color={colors.primary} />
              )}
              <AppText weight="semibold" tone="primary" numberOfLines={1}>
                Message
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Medicines of ${p.name}`}
              onPress={() =>
                router.push({
                  pathname: '/doctor/medicines/[patientId]',
                  params: { patientId: p.id, name: p.name },
                })
              }
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
            >
              <Pill size={icon.md} color={colors.primary} />
              <AppText weight="semibold" tone="primary" numberOfLines={1}>
                Medicines
              </AppText>
            </Pressable>
          </View>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((t) => {
          const active = tab === t.key;
          const Icon = t.icon;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(t.key)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Icon size={icon.sm} color={active ? colors.textInverse : colors.primary} />
              <AppText variant="label" weight="semibold" style={active ? styles.heroText : styles.tabText}>
                {t.label}
              </AppText>
              <View style={[styles.count, active && styles.countActive]}>
                <AppText variant="caption" weight="bold" style={active ? styles.heroText : styles.tabText}>
                  {counts[t.key]}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <View>
        {tab === 'visits' ? <Visits file={f} /> : null}
        {tab === 'records' ? <Records file={f} /> : null}
        {tab === 'tags' ? (
          <View style={styles.records}>
            <PatientTags patientId={p.id} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  gap: { gap: space.xs },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
  planLists: { gap: space.sm, marginTop: space.xs },
  planItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dotSmall: { width: 6, height: 6, borderRadius: radius.pill, backgroundColor: colors.primary },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  hero: {
    padding: space.lg,
    gap: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    overflow: 'hidden',
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heroText: { color: colors.textInverse },
  heroMuted: { color: colors.textInverseMuted },
  headerTitle: { alignItems: 'center' },
  headerName: { color: colors.text },
  headerId: { color: colors.textMuted },
  vitals: { flexDirection: 'row', gap: space.sm },
  vital: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
  },
  ctaRow: { flexDirection: 'row', gap: space.sm },
  cta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: touch.minHeight,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  ctaPressed: { backgroundColor: colors.surfaceMuted },
  tabs: { gap: space.sm, paddingVertical: space.xs },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    minHeight: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.primarySoftText },
  count: {
    minWidth: 22,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  countActive: { backgroundColor: colors.onPrimarySoft },
  entry: { flexDirection: 'row', gap: space.md },
  rail: { width: 14, alignItems: 'center' },
  dot: {
    width: 12,
    height: 12,
    marginTop: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.primarySoft,
  },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: space.xxs },
  date: { marginBottom: space.xs },
  card: {
    gap: space.xs,
    padding: space.md,
    marginBottom: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  items: {
    gap: space.sm,
    marginTop: space.sm,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    minHeight: touch.iconButton,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  filePressed: { opacity: 0.8 },
  records: { gap: space.lg },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  remarkTag: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  remarkBox: {
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pencil: { padding: space.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxs,
    paddingHorizontal: space.md,
    minHeight: touch.iconButton - 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  addPressed: { backgroundColor: colors.primaryPressed },
  planSections: { gap: space.md },
  planSection: { gap: space.sm },
  planPanel: {
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sectionCount: {
    minWidth: 22,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
  },
  sectionTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  planEmpty: { paddingLeft: space.xl },
  followBody: { gap: space.xxs, paddingLeft: space.xl },
  eduBody: { gap: space.sm, marginTop: space.xs },
  eduRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  yesNo: {
    flexDirection: 'row',
    gap: space.xxs,
    padding: 2,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  yesNoButton: {
    minWidth: 48,
    paddingVertical: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesNoActive: { backgroundColor: colors.primary },
  yesNoDisabled: { opacity: 0.6 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  branchRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  source: { gap: space.xxs },
  sourceItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  segment: {
    flexDirection: 'row',
    padding: space.xs,
    gap: space.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
    paddingHorizontal: space.xxs,
    minHeight: 40,
    borderRadius: radius.sm,
  },
  segmentOn: { backgroundColor: colors.surface, ...shadow },
});
