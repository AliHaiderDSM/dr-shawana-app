import { router } from 'expo-router';
import {
  Building2,
  Cake,
  FileText,
  KeyRound,
  ListChecks,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
  UserX,
} from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CardSkeleton, ErrorState } from '@/components/feedback/states';
import { AppText } from '@/components/ui/app-text';
import { Avatar, confirm, InfoRow, SectionHeader } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { useRefresh } from '@/hooks/use-refresh';
import { PRIVACY_POLICY_URL } from '@/lib/config';
import { formatDate, initials } from '@/lib/format';
import { useAppDispatch } from '@/redux/hooks';
import { colors, radius, space, touch } from '@/theme/tokens';
import { useGetMeQuery } from '@/redux/features/patient';
import { signOut } from '@/redux/features/auth';

export default function ProfileScreen() {
  const dispatch = useAppDispatch();
  const me = useGetMeQuery();
  const { refreshing, onRefresh } = useRefresh(me.refetch);
  const [leaving, setLeaving] = useState(false);
  const p = me.data;

  const logout = () =>
    confirm({
      title: 'Log out?',
      message: p?.hasPassword
        ? 'Log in again with your phone number and password.'
        : 'To log in again you will need a new code on WhatsApp or from the clinic, or make a password first.',
      confirmLabel: 'Log out',
      destructive: true,
      onConfirm: () => {
        setLeaving(true);
        void dispatch(signOut());
      },
    });

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {me.isLoading ? (
        <CardSkeleton count={2} />
      ) : !p ? (
        <ErrorState error={me.error} onRetry={me.refetch} retrying={me.isFetching} />
      ) : (
        <>
          <View style={styles.head}>
            <Avatar text={initials(p.name)} size={64} />
            <View style={styles.flex}>
              <AppText variant="heading" accessibilityRole="header">
                {p.name}
              </AppText>
              <AppText tone="muted">{p.phone}</AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit my details"
              onPress={() => router.push('/profile-edit')}
              hitSlop={8}
              style={styles.pencil}
            >
              <Pencil size={20} color={colors.primary} />
            </Pressable>
          </View>

          <Card>
            <InfoRow icon={Phone} label="Phone" value={p.phone} />
            {p.age !== null ? <InfoRow icon={UserRound} label="Age" value={`${p.age} years`} /> : null}
            {p.dateOfBirth ? (
              <InfoRow icon={Cake} label="Date of birth" value={formatDate(p.dateOfBirth)} />
            ) : null}
            <InfoRow icon={MapPin} label="City" value={[p.city, p.country].filter(Boolean).join(', ')} />
          </Card>

          {p.clinic ? (
            <>
              <SectionHeader title="Clinic" />
              <Card>
                <InfoRow icon={Building2} label="Name" value={p.clinic.name} />
                {p.clinic.phone ? <InfoRow icon={Phone} label="Phone" value={p.clinic.phone} /> : null}
                {p.clinic.address ? <InfoRow icon={MapPin} label="Address" value={p.clinic.address} /> : null}
              </Card>
            </>
          ) : null}

          <SectionHeader title="Account" />
          <View style={styles.actions}>
            <Button
              label={p.hasPassword ? 'Change password' : 'Make a password'}
              icon={KeyRound}
              variant="secondary"
              onPress={() => router.push('/password')}
            />
            <Button
              label="My medical records"
              icon={FileText}
              variant="secondary"
              onPress={() => router.push('/documents')}
            />
            <Button
              label="My requests"
              icon={ListChecks}
              variant="secondary"
              onPress={() => router.push('/requests')}
            />
            {PRIVACY_POLICY_URL ? (
              <Button
                label="Privacy policy"
                icon={ShieldCheck}
                variant="secondary"
                onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL!)}
              />
            ) : null}
            <Button
              label="Delete my account"
              icon={UserX}
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/contact',
                  params: {
                    category: 'other',
                    subject: 'Delete my account',
                    message:
                      'Please delete my DSM Nexus app account and the personal data the clinic is not required to keep.',
                  },
                })
              }
            />
            <Button label="Log out" icon={LogOut} variant="danger" loading={leaving} onPress={logout} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  flex: { flex: 1, minWidth: 0 },
  actions: { gap: space.md },
  pencil: {
    width: touch.iconButton,
    height: touch.iconButton,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
