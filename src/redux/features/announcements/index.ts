import { baseApi, unwrapData } from '../../api/baseApi';
import type { Announcement } from './types';

export const announcementsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getPatientAnnouncements: build.query<Announcement[], void>({
      query: () => '/patient/announcements',
      transformResponse: unwrapData<Announcement[]>,
      providesTags: ['Announcement'],
    }),
    getDoctorAnnouncements: build.query<Announcement[], void>({
      query: () => '/doctor/announcements',
      transformResponse: unwrapData<Announcement[]>,
      providesTags: ['Announcement'],
    }),
  }),
});

export const { useGetPatientAnnouncementsQuery, useGetDoctorAnnouncementsQuery } = announcementsApi;
export type { Announcement } from './types';
