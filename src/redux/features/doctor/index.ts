import type { SignedUrl } from '@/types/api';
import { baseApi, unwrapData } from '../../api/baseApi';
import { fileUpload } from '../../api/formData';
import { LIST } from '../../api/tagTypes';
import type {
  ChatPage,
  ChatMessage,
  ChatRealtime,
  MeetingLink,
  MeetingTimeInput,
  PushTokenInput,
} from '../chat/types';
import type { MedicineVisit } from '../intake/types';
import type {
  AddPatientTagInput,
  AppointmentsWhen,
  DoctorAppointmentsPage,
  DoctorHome,
  DoctorPatient,
  DoctorPatientTag,
  DoctorProfile,
  DoctorTag,
  DoctorTagDetail,
  EducationalResourceValues,
  OrganizeDoctorChatInput,
  PatientFile,
  PlanOptions,
  SendDoctorMessageInput,
  UpdateDoctorProfileInput,
} from './types';

interface TreatmentPlanBody {
  plan: string | null;
  catalogItemIds: string[];
}

const threadPath = (conversationId: string) => `/branch/chats/${encodeURIComponent(conversationId)}`;

export const doctorApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDoctorHome: build.query<DoctorHome, void>({
      query: () => '/doctor/home',
      transformResponse: unwrapData<DoctorHome>,
      providesTags: [{ type: 'DoctorHome', id: LIST }],
    }),
    getDoctorPatients: build.query<DoctorPatient[], { search?: string; patientNo?: number }>({
      query: ({ search, patientNo }) => ({
        url: '/doctor/patients',
        params: {
          ...(search ? { search } : {}),
          ...(patientNo ? { patientNo } : {}),
        },
      }),
      transformResponse: unwrapData<DoctorPatient[]>,
      providesTags: [{ type: 'DoctorPatient', id: LIST }],
    }),
    getDoctorAppointments: build.query<DoctorAppointmentsPage, { when: AppointmentsWhen; page: number }>({
      query: ({ when, page }) => ({ url: '/doctor/appointments', params: { when, page } }),
      transformResponse: unwrapData<DoctorAppointmentsPage>,
      serializeQueryArgs: ({ queryArgs }) => queryArgs.when,
      merge: (cached, incoming) =>
        incoming.page === 1
          ? incoming
          : {
              ...incoming,
              items: [
                ...cached.items,
                ...incoming.items.filter((a) => !cached.items.some((c) => c.id === a.id)),
              ],
            },
      forceRefetch: ({ currentArg, previousArg }) => currentArg?.page !== previousArg?.page,
      providesTags: [{ type: 'DoctorHome', id: LIST }],
    }),
    getDoctorMonth: build.query<DoctorAppointmentsPage, string>({
      query: (month) => ({ url: '/doctor/appointments', params: { month } }),
      transformResponse: unwrapData<DoctorAppointmentsPage>,
      providesTags: [{ type: 'DoctorHome', id: LIST }],
    }),
    getDoctorProfile: build.query<DoctorProfile, void>({
      query: () => '/doctor/profile',
      transformResponse: unwrapData<DoctorProfile>,
      providesTags: [{ type: 'DoctorProfile', id: LIST }],
    }),
    updateDoctorProfile: build.mutation<DoctorProfile, UpdateDoctorProfileInput>({
      query: (body) => ({ url: '/doctor/profile', method: 'PUT', body }),
      transformResponse: unwrapData<DoctorProfile>,
      invalidatesTags: (_r, error) =>
        error
          ? []
          : [
              { type: 'DoctorProfile', id: LIST },
              { type: 'DoctorHome', id: LIST },
            ],
    }),
    changeDoctorPassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/change-password', method: 'POST', body }),
    }),
    getDoctorPatientFile: build.query<PatientFile, string>({
      query: (patientId) => `/doctor/patients/${encodeURIComponent(patientId)}`,
      transformResponse: unwrapData<PatientFile>,
      providesTags: (_r, _e, patientId) => [{ type: 'DoctorPatient', id: patientId }],
    }),
    getDoctorPatientMedicines: build.query<MedicineVisit[], string>({
      query: (patientId) => `/doctor/patients/${encodeURIComponent(patientId)}/medicines`,
      transformResponse: unwrapData<MedicineVisit[]>,
      providesTags: (_r, _e, patientId) => [{ type: 'DoctorPatient', id: patientId }],
    }),
    openDoctorChat: build.mutation<{ conversationId: string }, string>({
      query: (patientId) => ({
        url: `/doctor/patients/${encodeURIComponent(patientId)}/chat`,
        method: 'POST',
      }),
      transformResponse: unwrapData<{ conversationId: string }>,
    }),
    getDoctorRecordUrl: build.query<SignedUrl, { patientId: string; fileId: string }>({
      query: ({ patientId, fileId }) =>
        `/doctor/patients/${encodeURIComponent(patientId)}/files/${encodeURIComponent(fileId)}/url`,
      transformResponse: unwrapData<SignedUrl>,
      keepUnusedDataFor: 0,
    }),
    saveDoctorRemarks: build.mutation<
      void,
      { consultationId: string; patientId: string; remarks: string | null }
    >({
      query: ({ consultationId, remarks }) => ({
        url: `/doctor/consultations/${encodeURIComponent(consultationId)}/remarks`,
        method: 'PUT',
        body: { remarks },
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error ? [] : [{ type: 'DoctorPatient', id: patientId }],
    }),
    saveDoctorEducationalResources: build.mutation<
      void,
      { consultationId: string; patientId: string; values: EducationalResourceValues }
    >({
      query: ({ consultationId, values }) => ({
        url: `/doctor/consultations/${encodeURIComponent(consultationId)}/educational-resources`,
        method: 'PUT',
        body: values,
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error ? [] : [{ type: 'DoctorPatient', id: patientId }],
    }),
    addDoctorTreatmentPlan: build.mutation<void, { patientId: string } & TreatmentPlanBody>({
      query: ({ patientId, ...body }) => ({
        url: `/doctor/patients/${encodeURIComponent(patientId)}/plans`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error ? [] : [{ type: 'DoctorPatient', id: patientId }],
    }),
    saveDoctorFollowUp: build.mutation<
      void,
      { prescriptionId: string; patientId: string; followupDate: string }
    >({
      query: ({ prescriptionId, followupDate }) => ({
        url: `/doctor/prescriptions/${encodeURIComponent(prescriptionId)}/follow-up`,
        method: 'PUT',
        body: { followupDate },
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error ? [] : [{ type: 'DoctorPatient', id: patientId }],
    }),
    getDoctorPlanOptions: build.query<PlanOptions, void>({
      query: () => '/doctor/plan-options',
      transformResponse: unwrapData<PlanOptions>,
      keepUnusedDataFor: 600,
    }),
    getDoctorTags: build.query<DoctorTag[], void>({
      query: () => '/doctor/appointment-tags',
      transformResponse: unwrapData<DoctorTag[]>,
      providesTags: [{ type: 'DoctorTag', id: LIST }],
    }),
    getDoctorTag: build.query<DoctorTagDetail, string>({
      query: (tagId) => `/doctor/appointment-tags/${encodeURIComponent(tagId)}`,
      transformResponse: unwrapData<DoctorTagDetail>,
      providesTags: (_r, _e, tagId) => [{ type: 'DoctorTag', id: tagId }],
    }),
    updateDoctorTag: build.mutation<unknown, { tagId: string; name?: string; color?: string }>({
      query: ({ tagId, ...body }) => ({
        url: `/doctor/appointment-tags/${encodeURIComponent(tagId)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_r, error) => (error ? [] : [{ type: 'DoctorTag' }, { type: 'DoctorPatient' }]),
    }),
    getDoctorPatientTags: build.query<DoctorPatientTag[], string>({
      query: (patientId) => `/doctor/patients/${encodeURIComponent(patientId)}/tags`,
      transformResponse: unwrapData<DoctorPatientTag[]>,
      providesTags: (_r, _e, patientId) => [{ type: 'DoctorPatient', id: `tags-${patientId}` }],
    }),
    addDoctorPatientTag: build.mutation<unknown, { patientId: string } & AddPatientTagInput>({
      query: ({ patientId, ...body }) => ({
        url: `/doctor/patients/${encodeURIComponent(patientId)}/tags`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error
          ? []
          : [
              { type: 'DoctorPatient', id: `tags-${patientId}` },
              { type: 'DoctorPatient', id: LIST },
              { type: 'DoctorTag', id: LIST },
            ],
    }),
    removeDoctorPatientTag: build.mutation<unknown, { patientId: string; tagId: string }>({
      query: ({ patientId, tagId }) => ({
        url: `/doctor/patients/${encodeURIComponent(patientId)}/tags/${encodeURIComponent(tagId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error
          ? []
          : [
              { type: 'DoctorPatient', id: `tags-${patientId}` },
              { type: 'DoctorPatient', id: LIST },
              { type: 'DoctorTag', id: LIST },
            ],
    }),
    updateDoctorTreatmentPlan: build.mutation<
      void,
      { planId: string; patientId: string } & TreatmentPlanBody
    >({
      query: ({ planId, plan, catalogItemIds }) => ({
        url: `/doctor/plans/${encodeURIComponent(planId)}`,
        method: 'PUT',
        body: { plan, catalogItemIds },
      }),
      invalidatesTags: (_r, error, { patientId }) =>
        error ? [] : [{ type: 'DoctorPatient', id: patientId }],
    }),
    saveDoctorPushToken: build.mutation<void, PushTokenInput>({
      query: (body) => ({ url: '/doctor/push-token', method: 'POST', body }),
    }),
    getDoctorThread: build.query<ChatPage, { conversationId: string; before?: string }>({
      query: ({ conversationId, before }) => ({
        url: `${threadPath(conversationId)}/messages`,
        params: before ? { before } : undefined,
      }),
      transformResponse: unwrapData<ChatPage>,
      providesTags: (_r, _e, { conversationId }) => [{ type: 'DoctorThread', id: conversationId }],
    }),
    sendDoctorMessage: build.mutation<ChatMessage, SendDoctorMessageInput>({
      query: ({ conversationId, body, file, replyToId, durationMs }) => {
        const extra = {
          ...(body ? { body } : {}),
          ...(replyToId ? { replyToId } : {}),
          ...(durationMs ? { durationMs: String(Math.round(durationMs)) } : {}),
        };
        return file
          ? fileUpload(`${threadPath(conversationId)}/messages`, 'file', file, extra)
          : {
              url: `${threadPath(conversationId)}/messages`,
              method: 'POST',
              body: { body, ...(replyToId ? { replyToId } : {}) },
            };
      },
      transformResponse: unwrapData<ChatMessage>,
      invalidatesTags: (_r, error, { conversationId }) =>
        error
          ? []
          : [
              { type: 'DoctorThread', id: conversationId },
              { type: 'DoctorHome', id: LIST },
              { type: 'DoctorPatient', id: LIST },
            ],
    }),
    deleteDoctorMessage: build.mutation<ChatMessage, { conversationId: string; messageId: string }>({
      query: ({ conversationId, messageId }) => ({
        url: `${threadPath(conversationId)}/messages/${encodeURIComponent(messageId)}`,
        method: 'DELETE',
      }),
      transformResponse: unwrapData<ChatMessage>,
      invalidatesTags: (_r, error, { conversationId }) =>
        error
          ? []
          : [
              { type: 'DoctorThread', id: conversationId },
              { type: 'DoctorHome', id: LIST },
              { type: 'DoctorPatient', id: LIST },
            ],
    }),
    organizeDoctorChat: build.mutation<void, OrganizeDoctorChatInput>({
      query: ({ conversationId, ...body }) => ({ url: threadPath(conversationId), method: 'PATCH', body }),
      invalidatesTags: (_r, error) =>
        error
          ? []
          : [
              { type: 'DoctorHome', id: LIST },
              { type: 'DoctorPatient', id: LIST },
            ],
    }),
    scheduleDoctorMeeting: build.mutation<ChatMessage, MeetingTimeInput & { conversationId: string }>({
      query: ({ conversationId, ...body }) => ({
        url: `${threadPath(conversationId)}/meetings`,
        method: 'POST',
        body,
      }),
      transformResponse: unwrapData<ChatMessage>,
      invalidatesTags: (_r, error, { conversationId }) =>
        error
          ? []
          : [
              { type: 'DoctorThread', id: conversationId },
              { type: 'DoctorHome', id: LIST },
            ],
    }),
    rescheduleDoctorMeeting: build.mutation<
      ChatMessage,
      MeetingTimeInput & { conversationId: string; meetingId: string }
    >({
      query: ({ conversationId, meetingId, ...body }) => ({
        url: `${threadPath(conversationId)}/meetings/${encodeURIComponent(meetingId)}`,
        method: 'PUT',
        body,
      }),
      transformResponse: unwrapData<ChatMessage>,
      invalidatesTags: (_r, error, { conversationId }) =>
        error
          ? []
          : [
              { type: 'DoctorThread', id: conversationId },
              { type: 'DoctorHome', id: LIST },
            ],
    }),
    cancelDoctorMeeting: build.mutation<ChatMessage, { conversationId: string; meetingId: string }>({
      query: ({ conversationId, meetingId }) => ({
        url: `${threadPath(conversationId)}/meetings/${encodeURIComponent(meetingId)}`,
        method: 'DELETE',
      }),
      transformResponse: unwrapData<ChatMessage>,
      invalidatesTags: (_r, error, { conversationId }) =>
        error
          ? []
          : [
              { type: 'DoctorThread', id: conversationId },
              { type: 'DoctorHome', id: LIST },
            ],
    }),
    joinDoctorMeeting: build.mutation<MeetingLink, { conversationId: string; meetingId: string }>({
      query: ({ conversationId, meetingId }) => ({
        url: `${threadPath(conversationId)}/meetings/${encodeURIComponent(meetingId)}/join`,
        method: 'POST',
      }),
      transformResponse: unwrapData<MeetingLink>,
    }),
    joinAppointmentMeeting: build.mutation<MeetingLink, string>({
      query: (appointmentId) => ({
        url: `/branch/chats/appointments/${encodeURIComponent(appointmentId)}/join`,
        method: 'POST',
      }),
      transformResponse: unwrapData<MeetingLink>,
    }),
    getDoctorChatFileUrl: build.query<SignedUrl, { conversationId: string; messageId: string }>({
      query: ({ conversationId, messageId }) =>
        `${threadPath(conversationId)}/messages/${encodeURIComponent(messageId)}/file`,
      transformResponse: unwrapData<SignedUrl>,
      keepUnusedDataFor: 0,
    }),
    getDoctorRealtime: build.query<ChatRealtime | null, void>({
      query: () => '/branch/chats/realtime',
      transformResponse: unwrapData<ChatRealtime | null>,
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const {
  useGetDoctorHomeQuery,
  useGetDoctorPatientsQuery,
  useGetDoctorPatientFileQuery,
  useGetDoctorPatientMedicinesQuery,
  useOpenDoctorChatMutation,
  useLazyGetDoctorRecordUrlQuery,
  useSaveDoctorRemarksMutation,
  useSaveDoctorEducationalResourcesMutation,
  useAddDoctorTreatmentPlanMutation,
  useUpdateDoctorTreatmentPlanMutation,
  useGetDoctorPlanOptionsQuery,
  useSaveDoctorFollowUpMutation,
  useScheduleDoctorMeetingMutation,
  useRescheduleDoctorMeetingMutation,
  useCancelDoctorMeetingMutation,
  useJoinDoctorMeetingMutation,
  useJoinAppointmentMeetingMutation,
  useOrganizeDoctorChatMutation,
  useGetDoctorTagsQuery,
  useGetDoctorTagQuery,
  useUpdateDoctorTagMutation,
  useGetDoctorPatientTagsQuery,
  useAddDoctorPatientTagMutation,
  useRemoveDoctorPatientTagMutation,
  useGetDoctorProfileQuery,
  useGetDoctorAppointmentsQuery,
  useGetDoctorMonthQuery,
  useUpdateDoctorProfileMutation,
  useChangeDoctorPasswordMutation,
  useSaveDoctorPushTokenMutation,
  useGetDoctorThreadQuery,
  useLazyGetDoctorThreadQuery,
  useSendDoctorMessageMutation,
  useDeleteDoctorMessageMutation,
  useLazyGetDoctorChatFileUrlQuery,
  useGetDoctorRealtimeQuery,
} = doctorApi;

export const doctorChatArrived = (conversationId?: string) =>
  baseApi.util.invalidateTags([
    { type: 'DoctorHome', id: LIST },
    { type: 'DoctorPatient', id: LIST },
    ...(conversationId
      ? [{ type: 'DoctorThread' as const, id: conversationId }]
      : [{ type: 'DoctorThread' as const }]),
  ]);

export * from './types';
