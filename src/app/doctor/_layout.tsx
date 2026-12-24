import { Stack } from 'expo-router';
import { useDoctorSession } from '@/hooks/use-doctor-session';
import { colors } from '@/theme/tokens';

export default function DoctorLayout() {
  useDoctorSession();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="chat/[conversationId]" options={{ title: 'Patient' }} />
      <Stack.Screen name="patient/[patientId]" options={{ title: 'Patient file' }} />
      <Stack.Screen name="archived-chats" options={{ title: 'Archived' }} />
      <Stack.Screen name="remarks/[consultationId]" options={{ title: 'Clinical remarks' }} />
      <Stack.Screen name="treatment-plan/[planId]" options={{ title: 'Plan of treatment' }} />
      <Stack.Screen name="appointments" options={{ title: 'Appointments' }} />
      <Stack.Screen name="tags/index" options={{ title: 'Tags' }} />
      <Stack.Screen name="tags/[tagId]" options={{ title: 'Tag' }} />
      <Stack.Screen name="today" options={{ title: "Today's appointments" }} />
      <Stack.Screen name="medicines/index" options={{ title: 'Medicines' }} />
      <Stack.Screen name="medicines/[patientId]" options={{ title: 'Medicines' }} />
      <Stack.Screen name="profile-edit" options={{ title: 'Edit profile' }} />
      <Stack.Screen name="password" options={{ title: 'Change password' }} />
    </Stack>
  );
}
