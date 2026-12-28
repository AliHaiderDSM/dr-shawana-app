import { Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  Ban,
  ChevronRight,
  FileImage,
  FileText,
  FolderHeart,
  ImagePlus,
  Mic,
  NotebookPen,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { canPreview, useDocumentViewer } from '@/components/document-viewer';
import { MeetingCard } from '@/components/chat/meeting-card';
import { MessageActionsSheet } from '@/components/chat/message-actions-sheet';
import { SwipeToReply } from '@/components/chat/swipe-to-reply';
import { VoiceNote } from '@/components/chat/voice-note';
import { ErrorState, SkeletonBlock } from '@/components/feedback/states';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { MAX_VOICE_SECONDS, useVoiceRecorder } from '@/hooks/use-voice-recorder';
import { AppText } from '@/components/ui/app-text';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDuration, formatTime } from '@/lib/format';
import { colors, fontSize, icon, maxFontScale, radius, space, touch } from '@/theme/tokens';
import type { ChatMessage, ChatPage } from '@/redux/features/chat';
import type { UploadableFile } from '@/types/api';
import { pickImageFile, validateImage } from '@/utils/files';
import { cachedMediaUri, downloadMediaToCache } from '@/utils/media-cache';

export type ChatSide = 'patient' | 'doctor';

export interface ChatSendInput {
  body: string;
  file: UploadableFile | null;
  replyToId: string | null;
  durationMs?: number | null;
}

export interface ChatThreadProps {
  me: ChatSide;
  otherLabel: string;
  title: string;
  initial: string;
  subtitle: string;
  headerLabel: string;
  onHeaderPress: () => void;
  latest: {
    data?: ChatPage;
    isLoading: boolean;
    isError: boolean;
    isFetching: boolean;
    error?: unknown;
    refetch: () => unknown;
  };
  loadOlder: (before: string) => Promise<ChatPage | null>;
  loadingOlder: boolean;
  send: (input: ChatSendInput) => Promise<unknown>;
  sending: boolean;
  fileUrl: (messageId: string) => Promise<string>;
  hint: string;
  emptyText: string;
  onOpenPlan?: (planId: string) => void;
  onOpenRecords?: () => void;
  joinMeeting?: (meetingId: string) => Promise<string>;
  onManageMeeting?: (message: ChatMessage) => void;
  onScheduleMeeting?: () => void;
  deleteMessage?: (messageId: string) => Promise<ChatMessage>;
  deleting?: boolean;
}

export const DELETED_TEXT = 'This message was deleted';
const OWN_DELETED_TEXT = 'You deleted this message';

const clock = (iso: string) => {
  const d = new Date(iso);
  return formatTime(`${d.getHours()}:${d.getMinutes()}`);
};

const dayOf = (iso: string) => formatDate(iso);

type Quotable = {
  sender: 'patient' | 'doctor';
  body: string | null;
  file: { name: string; type: string } | null;
  deleted?: boolean;
};

const quoteText = (m: Quotable) =>
  m.deleted
    ? DELETED_TEXT
    : m.body?.trim() || (m.file?.type.startsWith('audio/') ? 'Voice message' : (m.file?.name ?? 'Message'));

const canDelete = (m: ChatMessage, me: ChatSide) =>
  me === 'doctor' && m.sender === 'doctor' && !m.deleted && m.kind !== 'meeting';

function Quote({
  message,
  mine,
  me,
  otherLabel,
}: {
  message: Quotable;
  mine: boolean;
  me: ChatSide;
  otherLabel: string;
}) {
  return (
    <View style={[styles.quote, mine ? styles.quoteMine : styles.quoteTheirs]}>
      <AppText
        variant="caption"
        weight="semibold"
        style={{ color: mine ? colors.textInverse : colors.primary }}
      >
        {message.sender === me ? 'You' : otherLabel}
      </AppText>
      <AppText
        variant="caption"
        numberOfLines={2}
        style={[
          { color: mine ? colors.textInverseMuted : colors.textMuted },
          message.deleted && styles.italic,
        ]}
      >
        {quoteText(message)}
      </AppText>
    </View>
  );
}

function ChatSkeleton() {
  return (
    <View style={styles.skeleton} accessibilityLabel="Loading messages" accessibilityRole="progressbar">
      {[62, 48, 70, 40, 56].map((width, index) => (
        <View key={index} style={[styles.bubbleRow, index % 2 ? styles.right : styles.left]}>
          <View style={[styles.skeletonBubble, { width: `${width}%` }]}>
            <SkeletonBlock height={14} />
            <SkeletonBlock width="60%" height={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

function merge(...lists: ChatMessage[][]) {
  const byId = new Map<string, ChatMessage>();
  for (const list of lists) for (const m of list) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function DayChip({ iso }: { iso: string }) {
  return (
    <View style={styles.day}>
      <AppText variant="caption" tone="muted">
        {dayOf(iso)}
      </AppText>
    </View>
  );
}

function DeletedBubble({
  message,
  mine,
  showDay,
}: {
  message: ChatMessage;
  mine: boolean;
  showDay: boolean;
}) {
  const fg = mine ? colors.textInverseMuted : colors.textMuted;
  const text = mine ? OWN_DELETED_TEXT : DELETED_TEXT;
  return (
    <View style={styles.cell}>
      {showDay ? <DayChip iso={message.createdAt} /> : null}
      <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
        <View
          style={[styles.bubble, mine ? styles.mine : styles.theirs, styles.deletedBubble]}
          accessible
          accessibilityLabel={`${text}, ${clock(message.createdAt)}`}
        >
          <Ban size={icon.sm} color={fg} />
          <AppText style={[styles.italic, { color: fg }]}>{text}</AppText>
          <AppText variant="caption" style={[styles.deletedTime, { color: fg }]}>
            {clock(message.createdAt)}
          </AppText>
        </View>
      </View>
    </View>
  );
}

function Bubble({
  message,
  showDay,
  opening,
  onOpen,
  loadUrl,
  onReply,
  onOpenPlan,
  onOpenRecords,
  joining,
  onJoinMeeting,
  onManageMeeting,
  me,
  otherLabel,
  selected,
  onLongPress,
}: {
  message: ChatMessage;
  showDay: boolean;
  opening: boolean;
  onOpen: (m: ChatMessage) => void;
  loadUrl: (m: ChatMessage) => Promise<string>;
  onReply: (m: ChatMessage) => void;
  onOpenPlan?: (planId: string) => void;
  onOpenRecords?: () => void;
  joining: boolean;
  onJoinMeeting: (meetingId: string) => void;
  onManageMeeting?: (message: ChatMessage) => void;
  me: ChatSide;
  otherLabel: string;
  selected: boolean;
  onLongPress?: (m: ChatMessage) => void;
}) {
  const mine = message.sender === me;
  const hold = onLongPress ? () => onLongPress(message) : undefined;
  const isRecordUpload = message.kind === 'record_upload';
  const meeting = message.kind === 'meeting' ? (message.meeting ?? null) : null;
  const voice = message.file?.type.startsWith('audio/') ?? false;
  const isImage = message.file?.type.startsWith('image/') ?? false;
  const FileIcon = isImage ? FileImage : FileText;
  const fg = mine ? colors.textInverse : colors.text;
  const [localImage, setLocalImage] = useState<string | null>(null);
  useEffect(() => {
    const f = message.file;
    if (opening || !f || !f.type.startsWith('image/')) return;
    let active = true;
    void cachedMediaUri(message.id, f.name, f.type).then((uri) => {
      if (active) setLocalImage(uri);
    });
    return () => {
      active = false;
    };
  }, [opening, message.id, message.file]);
  if (message.deleted) return <DeletedBubble message={message} mine={mine} showDay={showDay} />;
  return (
    <View style={styles.cell}>
      {showDay ? <DayChip iso={message.createdAt} /> : null}
      <SwipeToReply onReply={() => onReply(message)} fromRight={mine}>
        <View style={[styles.bubbleRow, mine ? styles.right : styles.left, selected && styles.selectedRow]}>
          <Pressable
            onLongPress={hold}
            delayLongPress={300}
            disabled={!hold}
            style={[
              styles.bubble,
              mine ? styles.mine : styles.theirs,
              (isRecordUpload || meeting) && styles.noticeBubble,
            ]}
            accessible
            accessibilityLabel={`${mine ? 'You' : otherLabel}: ${message.body ?? (voice ? 'Voice message' : (message.file?.name ?? ''))}, ${clock(message.createdAt)}`}
            accessibilityHint={hold ? 'Long press for reply and delete' : undefined}
            accessibilityActions={hold ? [{ name: 'longpress', label: 'Message options' }] : undefined}
            onAccessibilityAction={hold ? () => hold() : undefined}
          >
            {me === 'doctor' && message.fromAdmin ? (
              <AppText
                variant="caption"
                weight="semibold"
                style={{ color: mine ? colors.textInverseMuted : colors.textMuted }}
              >
                Super Admin
              </AppText>
            ) : null}
            {message.replyTo ? (
              <Quote message={message.replyTo} mine={mine} me={me} otherLabel={otherLabel} />
            ) : null}
            {voice ? (
              <VoiceNote mine={mine} load={() => loadUrl(message)} durationMs={message.file?.durationMs} />
            ) : isImage && localImage && message.file ? (
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`Open ${message.file.name}`}
                onPress={() => onOpen(message)}
                onLongPress={hold}
                delayLongPress={300}
                style={styles.imagePreview}
              >
                <Image source={{ uri: localImage }} style={styles.imagePreviewImg} resizeMode="cover" />
                {opening ? (
                  <View style={styles.imageOverlay}>
                    <ActivityIndicator color={colors.textInverse} />
                  </View>
                ) : null}
              </Pressable>
            ) : message.file ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${message.file.name}`}
                onPress={() => onOpen(message)}
                onLongPress={hold}
                delayLongPress={300}
                style={[styles.file, { backgroundColor: mine ? colors.onPrimarySoft : colors.surfaceMuted }]}
              >
                {opening ? <ActivityIndicator color={fg} /> : <FileIcon size={icon.md} color={fg} />}
                <AppText variant="label" numberOfLines={2} style={[styles.flex, { color: fg }]}>
                  {message.file.name}
                </AppText>
              </Pressable>
            ) : null}
            {meeting ? (
              <MeetingCard
                meeting={meeting}
                joining={joining}
                joinLabel={me === 'doctor' ? 'Start meeting' : 'Join meeting'}
                onJoin={() => onJoinMeeting(meeting.id)}
                onManage={onManageMeeting ? () => onManageMeeting(message) : undefined}
              />
            ) : isRecordUpload ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${message.body ?? 'Uploaded medical records'}. Open medical records`}
                disabled={!onOpenRecords}
                onPress={() => onOpenRecords?.()}
                style={({ pressed }) => [styles.noticeCard, pressed && styles.planPressed]}
              >
                <FolderHeart size={icon.md} color={colors.info} />
                <View style={styles.planText}>
                  <AppText variant="caption" weight="bold" style={[styles.planTag, { color: colors.info }]}>
                    MEDICAL RECORDS
                  </AppText>
                  <AppText weight="semibold" style={{ color: colors.info }}>
                    {message.body ?? 'Uploaded new medical records.'}
                  </AppText>
                </View>
                {onOpenRecords ? <ChevronRight size={icon.md} color={colors.info} /> : null}
              </Pressable>
            ) : message.planId ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${message.body ?? 'Plan of treatment'}. Open the plan`}
                disabled={!onOpenPlan}
                onPress={() => message.planId && onOpenPlan?.(message.planId)}
                onLongPress={hold}
                delayLongPress={300}
                style={({ pressed }) => [
                  styles.planCard,
                  { backgroundColor: mine ? colors.onPrimarySoft : colors.primarySoft },
                  pressed && styles.planPressed,
                ]}
              >
                <NotebookPen size={icon.md} color={mine ? colors.textInverse : colors.primary} />
                <View style={styles.planText}>
                  <AppText
                    variant="caption"
                    weight="bold"
                    style={[styles.planTag, { color: mine ? colors.textInverseMuted : colors.primary }]}
                  >
                    PLAN OF TREATMENT
                  </AppText>
                  <AppText weight="semibold" style={{ color: fg }}>
                    {(message.body ?? '').split('\n')[0]}
                  </AppText>
                </View>
                {onOpenPlan ? (
                  <ChevronRight size={icon.md} color={mine ? colors.textInverse : colors.primary} />
                ) : null}
              </Pressable>
            ) : message.body ? (
              <AppText selectable style={{ color: fg }}>
                {message.body}
              </AppText>
            ) : null}
            <AppText
              variant="caption"
              style={[styles.time, { color: mine && !meeting ? colors.textInverseMuted : colors.textMuted }]}
            >
              {clock(message.createdAt)}
            </AppText>
          </Pressable>
        </View>
      </SwipeToReply>
    </View>
  );
}

export function ChatThread({
  me,
  otherLabel,
  title,
  initial,
  subtitle,
  headerLabel,
  onHeaderPress,
  latest,
  loadOlder,
  loadingOlder,
  send,
  sending,
  fileUrl,
  hint,
  emptyText,
  onOpenPlan,
  onOpenRecords,
  joinMeeting,
  onManageMeeting,
  onScheduleMeeting,
  deleteMessage,
  deleting = false,
}: ChatThreadProps) {
  const { view } = useDocumentViewer();
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [moreOlder, setMoreOlder] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<UploadableFile | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  const [confirming, setConfirming] = useState<ChatMessage | null>(null);
  const input = useRef<TextInput>(null);
  const { frame, inset } = useKeyboardInset();
  const voice = useVoiceRecorder();
  const finishing = useRef(false);

  const messages = merge(older, latest.data?.items ?? []);
  const newestFirst = [...messages].reverse();
  const hasMore = moreOlder ?? latest.data?.hasMore ?? false;
  const canSend = Boolean(text.trim() || file);

  const fetchOlder = async () => {
    const first = messages[0];
    if (!hasMore || !first || loadingOlder) return;
    const page = await loadOlder(first.createdAt).catch(() => null);
    if (!page) return;
    setOlder((current) => merge(page.items, current));
    setMoreOlder(page.hasMore);
  };

  const attach = () =>
    Alert.alert(
      'Send a photo',
      'A photo of a report, up to 10 MB.',
      [
        { text: 'Gallery', onPress: () => void pickImageFile(false).then(choose) },
        { text: 'Camera', onPress: () => void pickImageFile(true).then(choose) },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true },
    );

  function choose(picked: UploadableFile | null) {
    if (!picked) return;
    const problem = validateImage(picked);
    if (problem) Alert.alert('Cannot send this file', problem);
    else setFile(picked);
  }

  const submit = async () => {
    const body = text.trim();
    if (sending || (!body && !file)) return;
    try {
      await send({ body, file, replyToId: replyTo?.id ?? null });
      setText('');
      setFile(null);
      setReplyTo(null);
    } catch (error) {
      Alert.alert('Message not sent', errorMessage(error));
    }
  };

  const sendVoice = async () => {
    if (finishing.current) return;
    finishing.current = true;
    const recorded = await voice.finish().finally(() => {
      finishing.current = false;
    });
    if (!recorded) {
      Alert.alert('Too short', 'Hold on a little longer and speak, then press send.');
      return;
    }
    try {
      await send({
        body: '',
        file: recorded.file,
        durationMs: recorded.durationMs,
        replyToId: replyTo?.id ?? null,
      }).then(() => setReplyTo(null));
    } catch (error) {
      Alert.alert('Voice message not sent', errorMessage(error));
    }
  };

  const reachedLimit = voice.recording && voice.seconds >= MAX_VOICE_SECONDS;
  useEffect(() => {
    if (reachedLimit) void sendVoice();
  });

  const loadUrl = (message: ChatMessage) => fileUrl(message.id);

  const startReply = (message: ChatMessage) => {
    setReplyTo(message);
    input.current?.focus();
  };

  const removeMessage = async () => {
    if (!confirming || !deleteMessage) return;
    try {
      const updated = await deleteMessage(confirming.id);
      setOlder((current) => current.map((m) => (m.id === updated.id ? updated : m)));
      if (replyTo?.id === updated.id) setReplyTo(null);
      setConfirming(null);
    } catch (error) {
      setConfirming(null);
      Alert.alert('Message not deleted', errorMessage(error));
    }
  };

  const join = async (meetingId: string) => {
    if (!joinMeeting || joiningId) return;
    setJoiningId(meetingId);
    try {
      await Linking.openURL(await joinMeeting(meetingId));
    } catch (error) {
      Alert.alert('Could not join the meeting', errorMessage(error));
    } finally {
      setJoiningId(null);
    }
  };

  const open = async (message: ChatMessage) => {
    if (openingId) return;
    setOpeningId(message.id);
    try {
      const f = message.file;
      if (f && canPreview(f.type)) {
        let uri = await cachedMediaUri(message.id, f.name, f.type);
        if (!uri) {
          const signed = await fileUrl(message.id);
          uri = await downloadMediaToCache(message.id, f.name, f.type, signed);
        }
        view({ id: message.id, url: uri, name: f.name, contentType: f.type });
      } else {
        const url = await fileUrl(message.id);
        await WebBrowser.openBrowserAsync(url, {
          toolbarColor: colors.surface,
          controlsColor: colors.primary,
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        });
      }
    } catch (error) {
      Alert.alert('Could not open the file', errorMessage(error));
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['left', 'right', 'bottom']}>
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.textInverse,
          headerShadowVisible: false,
          headerRight: onScheduleMeeting
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Schedule a video consultation"
                  hitSlop={8}
                  onPress={onScheduleMeeting}
                  style={styles.headerAction}
                >
                  <Video size={icon.lg} color={colors.textInverse} />
                </Pressable>
              )
            : undefined,
          headerTitle: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={headerLabel}
              onPress={onHeaderPress}
              hitSlop={8}
              style={styles.header}
            >
              <View style={styles.avatar}>
                <AppText weight="bold" style={styles.avatarText}>
                  {initial}
                </AppText>
              </View>
              <View style={styles.flex}>
                <AppText weight="semibold" numberOfLines={1} style={styles.headerName}>
                  {title}
                </AppText>
                <AppText variant="caption" numberOfLines={1} style={styles.headerSub}>
                  {subtitle}
                </AppText>
              </View>
            </Pressable>
          ),
        }}
      />
      <View ref={frame} style={[styles.root, { paddingBottom: inset }]}>
        {latest.isError && !latest.data ? (
          <ErrorState error={latest.error} onRetry={latest.refetch} retrying={latest.isFetching} />
        ) : latest.isLoading ? (
          <ChatSkeleton />
        ) : (
          <FlatList
            inverted
            data={newestFirst}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            renderItem={({ item, index }) => {
              const olderItem = newestFirst[index + 1];
              return (
                <Bubble
                  message={item}
                  showDay={!olderItem || dayOf(olderItem.createdAt) !== dayOf(item.createdAt)}
                  opening={openingId === item.id}
                  onOpen={(m) => void open(m)}
                  loadUrl={loadUrl}
                  me={me}
                  otherLabel={otherLabel}
                  onOpenPlan={onOpenPlan}
                  onOpenRecords={onOpenRecords}
                  joining={joiningId === item.meeting?.id}
                  onJoinMeeting={(id) => void join(id)}
                  onManageMeeting={onManageMeeting}
                  onReply={startReply}
                  selected={selected?.id === item.id}
                  onLongPress={deleteMessage ? setSelected : undefined}
                />
              );
            }}
            onEndReached={() => void fetchOlder()}
            onEndReachedThreshold={0.2}
            ListFooterComponent={
              latest.isLoading || loadingOlder ? (
                <ActivityIndicator color={colors.primary} style={styles.loader} />
              ) : !hasMore ? (
                <AppText variant="caption" tone="muted" center style={styles.hint}>
                  {hint}
                </AppText>
              ) : null
            }
            ListEmptyComponent={
              latest.isLoading ? null : (
                <AppText tone="muted" center style={styles.hint}>
                  {emptyText}
                </AppText>
              )
            }
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          />
        )}

        <View style={styles.composer}>
          {replyTo ? (
            <View style={styles.replying}>
              <View style={styles.flex}>
                <Quote message={replyTo} mine={false} me={me} otherLabel={otherLabel} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel the reply"
                hitSlop={8}
                onPress={() => setReplyTo(null)}
              >
                <X size={icon.md} color={colors.textMuted} />
              </Pressable>
            </View>
          ) : null}
          {file ? (
            <View style={styles.pending}>
              <ImagePlus size={icon.sm} color={colors.textMuted} />
              <AppText variant="label" numberOfLines={1} style={styles.flex}>
                {file.name}
              </AppText>
              {sending ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove the file"
                  hitSlop={8}
                  onPress={() => setFile(null)}
                >
                  <X size={icon.md} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
          ) : null}
          {voice.recording ? (
            <View style={styles.inputRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete the recording"
                onPress={() => void voice.cancel()}
                style={styles.iconButton}
              >
                <Trash2 size={icon.lg} color={colors.danger} />
              </Pressable>
              <View style={styles.recordingBar} accessibilityLiveRegion="polite">
                <View style={styles.recDot} />
                <AppText weight="semibold" style={styles.flex}>
                  Recording {formatDuration(voice.seconds)}
                </AppText>
                <AppText variant="caption" tone="muted">
                  max {formatDuration(MAX_VOICE_SECONDS)}
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send voice message"
                onPress={() => void sendVoice()}
                style={styles.send}
              >
                <Send size={icon.md} color={colors.textInverse} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.inputRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Attach a photo"
                onPress={attach}
                disabled={sending}
                style={styles.iconButton}
              >
                <ImagePlus size={icon.lg} color={colors.textMuted} />
              </Pressable>
              <TextInput
                ref={input}
                value={text}
                onChangeText={setText}
                placeholder="Write a message"
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={4000}
                maxFontSizeMultiplier={maxFontScale}
                accessibilityLabel="Message"
                style={styles.input}
              />
              {canSend || sending ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send"
                  accessibilityState={{ disabled: sending, busy: sending }}
                  onPress={() => void submit()}
                  disabled={sending}
                  style={[styles.send, sending && styles.sendOff]}
                >
                  {sending ? (
                    <ActivityIndicator color={colors.textInverse} />
                  ) : (
                    <Send size={icon.md} color={colors.textInverse} />
                  )}
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Record a voice message"
                  onPress={() => void voice.start()}
                  style={styles.send}
                >
                  <Mic size={icon.md} color={colors.textInverse} />
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>
      <MessageActionsSheet
        visible={Boolean(selected)}
        preview={selected ? quoteText(selected) : ''}
        canDelete={selected ? canDelete(selected, me) : false}
        onReply={() => {
          const message = selected;
          setSelected(null);
          if (message) startReply(message);
        }}
        onDelete={() => {
          setConfirming(selected);
          setSelected(null);
        }}
        onClose={() => setSelected(null)}
      />
      <ConfirmModal
        visible={Boolean(confirming)}
        title="Delete message?"
        detail={confirming ? quoteText(confirming) : null}
        message={`It will be deleted for you and ${otherLabel}. They will see "${DELETED_TEXT}".`}
        confirmLabel="Delete for everyone"
        busy={deleting}
        onConfirm={() => void removeMessage()}
        onCancel={() => setConfirming(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    width: 260,
    maxWidth: '100%',
    padding: space.sm,
    borderRadius: radius.md,
  },
  planText: { flexShrink: 1, gap: space.xxs },
  planPressed: { opacity: 0.8 },
  noticeBubble: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    width: 260,
    maxWidth: '100%',
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.infoGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.infoBorder,
  },
  planTag: { letterSpacing: 0.6 },
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: 260 },
  headerAction: {
    width: touch.iconButton,
    height: touch.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.textInverse },
  headerName: { color: colors.textInverse },
  headerSub: { color: colors.textInverseMuted },
  list: { paddingHorizontal: space.md, paddingVertical: space.md, flexGrow: 1 },
  cell: { gap: space.sm, marginBottom: space.sm },
  day: {
    alignSelf: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  bubbleRow: { flexDirection: 'row' },
  right: { justifyContent: 'flex-end' },
  left: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: space.xs,
    borderRadius: radius.lg,
  },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: radius.sm / 2 },
  theirs: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: radius.sm / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.md,
    minHeight: touch.iconButton,
  },
  imagePreview: {
    width: 220,
    height: 220,
    maxWidth: '100%',
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  imagePreviewImg: { width: '100%', height: '100%' },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  time: { alignSelf: 'flex-end' },
  italic: { fontStyle: 'italic' },
  deletedBubble: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.xs },
  deletedTime: { marginLeft: space.xs, alignSelf: 'flex-end' },
  selectedRow: { backgroundColor: colors.primarySoft, borderRadius: radius.md },
  loader: { marginVertical: space.lg },
  hint: { marginVertical: space.lg, paddingHorizontal: space.lg },
  composer: {
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  iconButton: {
    width: touch.iconButton,
    height: touch.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: touch.iconButton,
    maxHeight: 140,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    fontSize: fontSize.md,
    color: colors.text,
  },
  send: {
    width: touch.iconButton,
    height: touch.iconButton,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.5 },
  recordingBar: {
    flex: 1,
    minHeight: touch.iconButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.dangerSoft,
  },
  recDot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.danger },
  quote: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderLeftWidth: 3,
    borderRadius: radius.sm,
    gap: space.xxs,
  },
  quoteMine: { backgroundColor: colors.onPrimarySoft, borderLeftColor: colors.textInverse },
  quoteTheirs: { backgroundColor: colors.surfaceMuted, borderLeftColor: colors.primary },
  replying: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  skeleton: { flex: 1, justifyContent: 'flex-end', gap: space.md, padding: space.md },
  skeletonBubble: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
});
