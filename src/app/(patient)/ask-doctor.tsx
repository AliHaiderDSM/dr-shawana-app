import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import {
  CheckCircle2,
  ListChecks,
  Lock,
  MessageCircleQuestion,
  Reply,
  Send,
  Stethoscope,
} from 'lucide-react-native';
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

const DEFAULT_SUBJECT = 'Question for Dr. Shawana';

const schema = z.object({
  topic: z.string().trim().max(150, 'Keep the topic under 150 characters'),
  message: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters')
    .max(4000, 'Keep the question under 4000 characters'),
});

type Values = z.input<typeof schema>;

const STEPS = [
  { icon: MessageCircleQuestion, text: 'Write your question in your own words.' },
  { icon: Lock, text: "Only Dr. Shawana's team reads it, not the other branches." },
  { icon: Reply, text: 'The reply comes here in the app, under My questions.' },
];

function Sent({ request, onAnother }: { request: ManagementRequest; onAnother: () => void }) {
  const status = REQUEST_STATUS[request.status];
  return (
    <View style={styles.sent} accessibilityLiveRegion="polite">
      <View style={styles.sentIcon}>
        <CheckCircle2 size={36} color={colors.success} />
      </View>
      <AppText variant="heading" center accessibilityRole="header">
        Question sent to Dr. Shawana
      </AppText>
      <AppText tone="muted" center>
        Her team will read it and reply here in the app. Keep this number for reference.
      </AppText>
      <Card style={styles.sentCard}>
        <AppText variant="caption" tone="muted">
          Question number
        </AppText>
        <AppText variant="heading" selectable>
          {request.requestNo}
        </AppText>
        <StatusBadge label={status.label} tone={status.tone} icon={status.icon} />
      </Card>
      <Button label="View my question" onPress={() => router.push(`/requests/${request.id}`)} />
      <Button label="Ask another question" variant="ghost" onPress={onAnother} />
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
      footer={
        <Button label="Send to Dr. Shawana" icon={Send} loading={isLoading} onPress={() => void submit()} />
      }
    >
      <View style={styles.hero}>
        <View style={styles.heroAvatar}>
          <Stethoscope size={26} color={colors.textInverse} />
        </View>
        <View style={styles.flex}>
          <AppText variant="title" accessibilityRole="header" style={styles.heroText}>
            Ask Dr. Shawana
          </AppText>
          <AppText variant="label" style={styles.heroMuted}>
            A private question straight to Dr. Shawana and her team.
          </AppText>
        </View>
      </View>

      <Card style={styles.steps}>
        {STEPS.map(({ icon: Icon, text }) => (
          <View key={text} style={styles.step}>
            <View style={styles.stepIcon}>
              <Icon size={18} color={colors.primary} />
            </View>
            <AppText variant="label" style={styles.flex}>
              {text}
            </AppText>
          </View>
        ))}
      </Card>

      <Notice tone="warning">
        <AppText variant="label" weight="semibold">
          Not for emergencies.
        </AppText>
        <AppText variant="label">
          If you feel very unwell, call emergency services or go to the nearest hospital.
        </AppText>
      </Notice>

      {error ? <Notice tone="warning">{errorMessage(error)}</Notice> : null}

      <FormField
        control={form.control}
        name="topic"
        label="Topic (optional)"
        placeholder="e.g. HRT dose, lab report"
        maxLength={150}
        returnKeyType="next"
      />
      <FormField
        control={form.control}
        name="message"
        label="Your question"
        multiline
        maxLength={4000}
        counter={4000}
        hint="Your name and phone are added for you."
      />

      <Button
        label="My questions and replies"
        icon={ListChecks}
        variant="secondary"
        onPress={() => router.push('/requests')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: space.xs },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  heroAvatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: { color: colors.textInverse },
  heroMuted: { color: colors.textInverseMuted },
  steps: { gap: space.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
