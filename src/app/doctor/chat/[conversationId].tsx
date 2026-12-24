import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { ChatThread } from '@/components/chat/chat-thread';
import { meetingState, meetingWhen } from '@/components/chat/meeting-card';
import { MeetingScheduleModal } from '@/components/chat/meeting-schedule-modal';
import { errorMessage } from '@/lib/errors';
import type { ChatMeeting, MeetingTimeInput } from '@/redux/features/chat';
import { baseApi } from '@/redux/api/baseApi';
import { LIST } from '@/redux/api/tagTypes';
import { useAppDispatch } from '@/redux/hooks';
import {
  useCancelDoctorMeetingMutation,
  useDeleteDoctorMessageMutation,
  useGetDoctorPatientsQuery,
  useJoinDoctorMeetingMutation,
  useGetDoctorThreadQuery,
  useLazyGetDoctorChatFileUrlQuery,
  useLazyGetDoctorThreadQuery,
  useRescheduleDoctorMeetingMutation,
  useScheduleDoctorMeetingMutation,
  useSendDoctorMessageMutation,
} from '@/redux/features/doctor';

type Scheduling = { meeting: ChatMeeting | null } | null;

const minutesOf = (meeting: ChatMeeting) =>
  Math.round((new Date(meeting.endsAt).getTime() - new Date(meeting.startsAt).getTime()) / 60_000);

export default function DoctorChatScreen() {
  const {
    conversationId = '',
    patientId = '',
    name,
  } = useLocalSearchParams<{ conversationId: string; patientId?: string; name?: string }>();
  const dispatch = useAppDispatch();
  const patient = useGetDoctorPatientsQuery(
    {},
    {
      selectFromResult: ({ data }) => ({ data: data?.find((p) => p.conversationId === conversationId) }),
    },
  ).data;
  const title = patient?.name || name || 'Patient';
  const initial = title.trim().charAt(0).toUpperCase() || 'P';
  const id = patient?.id ?? patientId;
  const latest = useGetDoctorThreadQuery(
    { conversationId },
    { skip: !conversationId, refetchOnMountOrArgChange: true },
  );
  const [loadOlder, olderState] = useLazyGetDoctorThreadQuery();
  const [sendMessage, sendState] = useSendDoctorMessageMutation();
  const [deleteMessage, deleteState] = useDeleteDoctorMessageMutation();
  const [getFileUrl] = useLazyGetDoctorChatFileUrlQuery();
  const [scheduleMeeting, scheduleState] = useScheduleDoctorMeetingMutation();
  const [rescheduleMeeting, rescheduleState] = useRescheduleDoctorMeetingMutation();
  const [cancelMeeting] = useCancelDoctorMeetingMutation();
  const [joinMeeting] = useJoinDoctorMeetingMutation();
  const [scheduling, setScheduling] = useState<Scheduling>(null);

  const saveMeeting = async (input: MeetingTimeInput, startNow: boolean) => {
    const editing = scheduling?.meeting;
    try {
      const card = editing
        ? await rescheduleMeeting({ conversationId, meetingId: editing.id, ...input }).unwrap()
        : await scheduleMeeting({ conversationId, ...input }).unwrap();
      setScheduling(null);
      if (startNow && card.meeting) {
        const link = await joinMeeting({ conversationId, meetingId: card.meeting.id }).unwrap();
        await Linking.openURL(link.url);
      }
    } catch (error) {
      Alert.alert(editing ? 'Time not changed' : 'Meeting not started', errorMessage(error));
    }
  };

  const confirmCancel = (meeting: ChatMeeting) =>
    Alert.alert('Cancel this video consultation?', `${meetingWhen(meeting)}. The patient is told.`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel meeting',
        style: 'destructive',
        onPress: () =>
          void cancelMeeting({ conversationId, meetingId: meeting.id })
            .unwrap()
            .catch((error: unknown) => Alert.alert('Meeting not cancelled', errorMessage(error))),
      },
    ]);

  const manageMeeting = (meeting: ChatMeeting) => {
    const state = meetingState(meeting);
    if (state !== 'upcoming' && state !== 'open') return;
    Alert.alert('Video consultation', meetingWhen(meeting), [
      { text: 'Change time', onPress: () => setScheduling({ meeting }) },
      { text: 'Cancel meeting', style: 'destructive', onPress: () => confirmCancel(meeting) },
      { text: 'Close', style: 'cancel' },
    ]);
  };

  const seenAt = latest.data ? (latest.data.items.at(-1)?.id ?? 'empty') : null;
  useEffect(() => {
    if (!seenAt) return;
    dispatch(
      baseApi.util.invalidateTags([
        { type: 'DoctorHome', id: LIST },
        { type: 'DoctorPatient', id: LIST },
      ]),
    );
  }, [seenAt, dispatch]);

  return (
    <>
      <ChatThread
        me="doctor"
        otherLabel={title}
        title={title}
        initial={initial}
        subtitle={patient?.phone ? `${patient.phone} · Tap for patient file` : 'Tap for patient file'}
        headerLabel={`${title}, open the patient file`}
        onHeaderPress={() => {
          if (id)
            router.push({ pathname: '/doctor/patient/[patientId]', params: { patientId: id, from: 'chat' } });
        }}
        latest={latest}
        loadOlder={(before) => loadOlder({ conversationId, before }).unwrap()}
        loadingOlder={olderState.isFetching}
        send={(input) => sendMessage({ conversationId, ...input }).unwrap()}
        sending={sendState.isLoading}
        deleteMessage={(messageId) => deleteMessage({ conversationId, messageId }).unwrap()}
        deleting={deleteState.isLoading}
        fileUrl={async (messageId) => (await getFileUrl({ conversationId, messageId }).unwrap()).url}
        hint="Only you and this patient see these messages."
        onOpenPlan={
          id
            ? () =>
                router.push({
                  pathname: '/doctor/patient/[patientId]',
                  params: { patientId: id, from: 'chat' },
                })
            : undefined
        }
        onOpenRecords={
          id
            ? () =>
                router.push({
                  pathname: '/doctor/patient/[patientId]',
                  params: { patientId: id, from: 'chat', tab: 'records' },
                })
            : undefined
        }
        emptyText="Write the first message. The patient gets a notification."
        onScheduleMeeting={() => setScheduling({ meeting: null })}
        onManageMeeting={(message) => (message.meeting ? manageMeeting(message.meeting) : undefined)}
        joinMeeting={async (meetingId) => (await joinMeeting({ conversationId, meetingId }).unwrap()).url}
      />
      {scheduling ? (
        <MeetingScheduleModal
          visible
          title={scheduling.meeting ? 'Change the time' : 'Schedule a video consultation'}
          saveLabel={scheduling.meeting ? 'Save time' : 'Schedule'}
          initial={
            scheduling.meeting
              ? { startsAt: scheduling.meeting.startsAt, durationMinutes: minutesOf(scheduling.meeting) }
              : undefined
          }
          saving={scheduleState.isLoading || rescheduleState.isLoading}
          onSave={(input, startNow) => void saveMeeting(input, startNow)}
          onClose={() => setScheduling(null)}
        />
      ) : null}
    </>
  );
}
