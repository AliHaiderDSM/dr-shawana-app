import { baseApi, unwrapData } from '../../api/baseApi';

export interface AppVersionPolicy {
  latestVersion: string;
  minSupportedVersion: string;
  androidUrl: string;
  iosUrl: string | null;
  message: string | null;
}

export const appVersionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAppVersion: build.query<AppVersionPolicy | null, void>({
      query: () => '/app/version',
      transformResponse: unwrapData<AppVersionPolicy | null>,
    }),
  }),
});

export const { useGetAppVersionQuery } = appVersionApi;
