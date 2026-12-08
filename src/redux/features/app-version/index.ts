import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { baseApi, unwrapData } from '../../api/baseApi';

export interface AppVersionPolicy {
  latestVersion: string;
  minSupportedVersion: string;
  androidUrl: string;
  iosUrl: string | null;
  message: string | null;
}

const CURRENT = Constants.expoConfig?.version ?? '0.0.0';

function versionUrl() {
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? `&platform=${Platform.OS}` : '';
  return `/app/version?current=${encodeURIComponent(CURRENT)}${platform}`;
}

export const appVersionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAppVersion: build.query<AppVersionPolicy | null, void>({
      query: () => versionUrl(),
      transformResponse: unwrapData<AppVersionPolicy | null>,
    }),
  }),
});

export const { useGetAppVersionQuery } = appVersionApi;
