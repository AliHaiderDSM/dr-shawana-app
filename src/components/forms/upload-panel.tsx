import { FileText, ImageIcon, Plus, RotateCcw, ScanLine, Upload, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Notice } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { DOCUMENT_TYPE_HINTS, DOCUMENT_TYPE_LABELS } from '@/lib/document-types';
import { errorMessage } from '@/lib/errors';
import { formatSize } from '@/lib/format';
import { colors, icon, radius, space, touch } from '@/theme/tokens';
import {
  type DocumentType,
  useScanDocumentMutation,
  useUploadDocumentMutation,
} from '@/redux/features/documents';
import type { UploadableFile } from '@/types/api';
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_FILES,
  pickDocumentFiles,
  pickImageFiles,
  validateFile,
} from '@/utils/files';

export function UploadPanel() {
  const [files, setFiles] = useState<UploadableFile[]>([]);
  const [type, setType] = useState<DocumentType>('medical_record');
  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [upload, { isLoading: busy, error, reset }] = useUploadDocumentMutation();
  const [scan, { isLoading: scanning }] = useScanDocumentMutation();
  const handle = useRef<{ abort: () => void } | null>(null);

  const addFiles = (current: UploadableFile[], picked: UploadableFile[]) => {
    reset();
    const room = MAX_UPLOAD_FILES - current.length;
    const valid: UploadableFile[] = [];
    let firstError: string | null = null;
    for (const file of picked) {
      const invalid = validateFile(file);
      if (invalid) {
        firstError ??= invalid;
        continue;
      }
      valid.push(file);
    }
    const tooMany = valid.length > room;
    setProblem(tooMany ? `You can add at most ${MAX_UPLOAD_FILES} files at a time.` : firstError);
    setFiles([...current, ...valid.slice(0, room)]);
  };

  const pickInto = (kind: DocumentType, current: UploadableFile[]) =>
    Alert.alert(
      DOCUMENT_TYPE_LABELS[kind],
      kind === 'imaging'
        ? 'Scans such as ultrasound, mammogram or DEXA. They are kept in your medical records.'
        : 'Lab or blood test reports. Your doctor uses them for your results.',
      [
        {
          text: 'Files',
          onPress: () =>
            void pickDocumentFiles(MAX_UPLOAD_FILES - current.length).then((picked) => {
              if (picked.length === 0) return;
              setType(kind);
              addFiles(current, picked);
            }),
        },
        {
          text: 'Photos',
          onPress: () =>
            void pickImageFiles(MAX_UPLOAD_FILES - current.length).then((picked) => {
              if (picked.length === 0) return;
              setType(kind);
              addFiles(current, picked);
            }),
        },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true },
    );

  const pick = (kind: DocumentType) => pickInto(kind, files);
  const removeAt = (index: number) => {
    setFiles((current) => current.filter((_, i) => i !== index));
    setProblem(null);
    reset();
  };

  const start = async () => {
    if (files.length === 0 || busy) return;
    const request = upload({ files, title: title.trim(), type });
    handle.current = request;
    let saved;
    try {
      saved = await request.unwrap();
      setFiles([]);
      setTitle('');
    } catch {
      return;
    } finally {
      handle.current = null;
    }
    if (!saved || saved.type !== 'medical_record') {
      Alert.alert('Report uploaded', 'The clinic can now see it in your medical records.');
      return;
    }
    try {
      const result = await scan(saved.id).unwrap();
      Alert.alert(
        'Report uploaded',
        result.saved > 0
          ? `${result.saved} test result${result.saved === 1 ? ' was' : 's were'} read from your report and shared with your doctor.`
          : 'The clinic can now see it in your medical records.',
      );
    } catch {
      Alert.alert('Report uploaded', 'The clinic can now see it in your medical records.');
    }
  };

  const cancelled = (error as { name?: string } | undefined)?.name === 'AbortError';
  const failed = error && !cancelled ? errorMessage(error) : null;

  return (
    <Card>
      <AppText variant="subheading">Add a report</AppText>
      <AppText variant="label" tone="muted">
        PDF or photo, up to {MAX_UPLOAD_FILES} files, each up to {formatSize(MAX_UPLOAD_BYTES)}. Your doctor
        sees them with your records.
      </AppText>

      {scanning ? (
        <View style={styles.uploading} accessibilityRole="progressbar" accessibilityState={{ busy: true }}>
          <ActivityIndicator color={colors.primary} />
          <AppText variant="caption" tone="muted">
            Reading your report… keep the app open.
          </AppText>
        </View>
      ) : files.length === 0 ? (
        <View style={styles.pickers}>
          <PickButton type="medical_record" icon={FileText} onPress={() => pick('medical_record')} />
          <PickButton type="imaging" icon={ScanLine} onPress={() => pick('imaging')} />
        </View>
      ) : (
        <View style={styles.list}>
          {files.map((file, index) => (
            <View key={`${file.uri}-${index}`} style={styles.picked}>
              {file.mimeType === 'application/pdf' ? (
                <FileText size={icon.md} color={colors.primary} />
              ) : (
                <ImageIcon size={icon.md} color={colors.primary} />
              )}
              <View style={styles.flex}>
                <AppText variant="label" numberOfLines={2}>
                  {file.name}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {DOCUMENT_TYPE_LABELS[type]}
                  {file.size ? ` · ${formatSize(file.size)}` : ''}
                </AppText>
              </View>
              {!busy ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${file.name}`}
                  onPress={() => removeAt(index)}
                  hitSlop={8}
                  style={styles.remove}
                >
                  <X size={icon.md} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ))}
          {!busy && files.length < MAX_UPLOAD_FILES ? (
            <Button label="Add more files" icon={Plus} variant="ghost" onPress={() => pick(type)} />
          ) : null}
        </View>
      )}

      {problem ? <Notice tone="warning">{problem}</Notice> : null}

      {files.length > 0 ? (
        <>
          <TextField
            label="Title (optional)"
            placeholder="e.g. Blood test, March"
            value={title}
            onChangeText={setTitle}
            maxLength={200}
            editable={!busy}
          />
          {busy ? (
            <View
              style={styles.progressWrap}
              accessibilityRole="progressbar"
              accessibilityState={{ busy: true }}
            >
              <View style={styles.uploading}>
                <ActivityIndicator color={colors.primary} />
                <AppText variant="caption" tone="muted">
                  Uploading… keep the app open.
                </AppText>
              </View>
              <Button label="Cancel" variant="ghost" onPress={() => handle.current?.abort()} />
            </View>
          ) : failed ? (
            <>
              <Notice tone="warning">{failed}</Notice>
              <Button label="Try again" icon={RotateCcw} onPress={() => void start()} />
            </>
          ) : (
            <Button
              label={files.length > 1 ? `Upload ${files.length} files` : 'Upload report'}
              icon={Upload}
              onPress={() => void start()}
            />
          )}
        </>
      ) : null}
    </Card>
  );
}

function PickButton({
  type,
  icon: Icon,
  onPress,
}: {
  type: DocumentType;
  icon: typeof FileText;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${DOCUMENT_TYPE_LABELS[type]}. ${DOCUMENT_TYPE_HINTS[type]}`}
      onPress={onPress}
      style={({ pressed }) => [styles.pick, pressed && styles.pickPressed]}
    >
      <Icon size={icon.lg} color={colors.primary} />
      <AppText variant="caption" weight="semibold" center numberOfLines={2}>
        {DOCUMENT_TYPE_LABELS[type]}
      </AppText>
      <AppText variant="caption" tone="muted" center>
        {DOCUMENT_TYPE_HINTS[type]}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  list: { gap: space.sm },
  pickers: { flexDirection: 'row', gap: space.sm },
  pick: {
    flex: 1,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  pickPressed: { opacity: 0.8 },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  remove: {
    width: touch.iconButton,
    height: touch.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressWrap: { gap: space.sm },
  uploading: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
