import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { CheckCircle2, Lock, MessageCircleWarning, Send } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { AppText } from '@/components/ui/app-text';
import { Notice } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Screen } from '@/components/ui/screen';
import { StatusBadge } from '@/components/ui/status-badge';
import { errorMessage, fieldErrors } from '@/lib/errors';
import { REQUEST_STATUS } from '@/lib/labels';
import { colors, radius, space } from '@/theme/tokens';
import { type ManagementRequest, useCreateRequestMutation } from '@/redux/features/management-requests';

const DEFAULT_SUBJECT = 'Concern for Dr. Shawana';

const schema = z.object({
  topic: z.string().trim().max(150, 'Keep the subject under 150 characters'),
  message: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters')
    .max(4000, 'Keep your concern under 4000 characters'),
});

type Values = z.input<typeof schema>;

function Sent({ request, onAnother }: { request: ManagementRequest; onAnother: () => void }) {
  const status = REQUEST_STATUS[request.status];
  return (
    <View style={styles.sent} accessibilityLiveRegion="polite">
      <View style={styles.sentIcon}>
        <CheckCircle2 size={36} color={colors.success} />
      </View>
      <AppText variant="heading" center accessibilityRole="header">
        Concern sent to Dr. Shawana
      </AppText>
      <AppText tone="muted" center>
        Dr. Shawana and her team will read it and reply here in the app. Keep this number for reference.
      </AppText>
      <Card style={styles.sentCard}>
        <AppText variant="caption" tone="muted">
          Concern number
        </AppText>
        <AppText variant="heading" selectable>
          {request.requestNo}
        </AppText>
        <StatusBadge label={status.label} tone={status.tone} icon={status.icon} />
      </Card>
      <Button label="View my concern" onPress={() => router.push(`/requests/${request.id}`)} />
      <Button label="Share another concern" variant="ghost" onPress={onAnother} />
    </View>
  );
}

export default function AskDoctorScreen() {
  const [createRequest, { isLoading, error, reset }] = useCreateRequestMutation();
  const [sent, setSent] = useState<ManagementRequest | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { topic: '', message: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    if (isLoading) return;
    try {
      const created = await createRequest({
        category: 'ask_doctor',
        subject: values.topic.trim() || DEFAULT_SUBJECT,
        message: values.message.trim(),
      }).unwrap();
      form.reset({ topic: '', message: '' });
      setSent(created);
    } catch (err) {
      for (const [field, message] of Object.entries(fieldErrors(err))) {
        if (field === 'message') form.setError('message', { message });
        if (field === 'subject') form.setError('topic', { message });
      }
    }
  });

  if (sent) {
    return (
      <Screen>
        <Sent
          request={sent}
          onAnother={() => {
            reset();
            setSent(null);
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      keyboard
      footer={<Button label="Submit Concern" icon={Send} loading={isLoading} onPress={() => void submit()} />}
    >
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <MessageCircleWarning size={30} color={colors.textInverse} />
        </View>
        <View style={styles.heroDivider} />
        <View style={styles.flex}>
          <AppText variant="title" accessibilityRole="header" style={styles.heroText}>
            Share Your Concerns
          </AppText>
          <AppText variant="label" style={styles.heroMuted}>
            Share your complaints directly with Dr. Shawana and her team.
          </AppText>
        </View>
      </View>

      <Card>
        <View style={styles.privacy}>
          <View style={styles.privacyIcon}>
            <Lock size={22} color={colors.primary} />
          </View>
          <View style={styles.privacyDivider} />
          <AppText variant="label" weight="semibold" style={styles.flex}>
            Report concerns about doctors, staff, management or services confidentially, and view responses
            under My requests.
          </AppText>
        </View>
      </Card>

      <Notice>
        <AppText variant="label" weight="semibold">
          This section is intended for complaints only.
        </AppText>
        <AppText variant="label">
          For medical concerns or treatment-related questions, please consult your treating doctor.
        </AppText>
      </Notice>

      {error ? <Notice tone="warning">{errorMessage(error)}</Notice> : null}

      <FormField
        control={form.control}
        name="topic"
        label="Subject (Optional)"
        placeholder="e.g. Doctor, staff, management"
        maxLength={150}
        returnKeyType="next"
      />
      <FormField
        control={form.control}
        name="message"
        label="Your Concern"
        placeholder="Describe your concern…"
        multiline
        maxLength={4000}
        counter={4000}
        hint="Your name and phone number are automatically included."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: space.xs },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    marginTop: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.onPrimarySoft },
  heroText: { color: colors.textInverse },
  heroMuted: { color: colors.textInverseMuted },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  privacyIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
  sent: { alignItems: 'stretch', gap: space.lg, paddingTop: space.xl },
  sentIcon: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentCard: { alignItems: 'flex-start' },
});
