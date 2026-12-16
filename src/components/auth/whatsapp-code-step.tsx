import { MessageCircle } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Notice } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import type { useWhatsappCode } from '@/hooks/use-whatsapp-code';
import { errorMessage } from '@/lib/errors';
import { space } from '@/theme/tokens';

interface WhatsappCodeStepProps {
  otp: ReturnType<typeof useWhatsappCode>;
  phoneField: ReactNode;
  children: ReactNode;
  onSend: () => void;
}

export function WhatsappCodeStep({ otp, phoneField, children, onSend }: WhatsappCodeStepProps) {
  const codeStep = otp.step === 'code';
  return (
    <View style={styles.form}>
      {otp.error ? <Notice tone="warning">{errorMessage(otp.error)}</Notice> : null}
      {phoneField}
      {codeStep ? (
        <>
          {otp.phoneEnding ? (
            <Notice>
              {`We sent a 6-digit code on WhatsApp to the number ending in ${otp.phoneEnding}. It works for 5 minutes.`}
            </Notice>
          ) : null}
          {children}
          <Button
            label={
              otp.wait > 0
                ? `Send again in ${otp.wait}s`
                : otp.phoneEnding
                  ? 'Send the code again'
                  : 'Send a code on WhatsApp'
            }
            variant="ghost"
            disabled={otp.wait > 0}
            loading={otp.sending}
            onPress={onSend}
          />
          <AppText variant="label" tone="muted" center>
            No WhatsApp on this number? Ask the clinic for a login code and enter it here.
          </AppText>
        </>
      ) : (
        <>
          <Button label="Send code on WhatsApp" icon={MessageCircle} loading={otp.sending} onPress={onSend} />
          <Button label="I have a code from the clinic" variant="ghost" onPress={otp.enterClinicCode} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space.md } });
