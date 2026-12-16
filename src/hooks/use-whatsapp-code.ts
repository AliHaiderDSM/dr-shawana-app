import { useEffect, useState } from 'react';
import { useRequestOtpMutation } from '@/redux/features/auth';

export function useWhatsappCode() {
  const [request, { isLoading, error, reset }] = useRequestOtpMutation();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phoneEnding, setPhoneEnding] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const waiting = wait > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWait((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const send = async (phone: string) => {
    const sent = await request({ phone })
      .unwrap()
      .catch(() => null);
    if (!sent) return false;
    setPhoneEnding(sent.phoneEnding);
    setWait(sent.resendInSeconds);
    setStep('code');
    return true;
  };

  const enterClinicCode = () => {
    reset();
    setPhoneEnding(null);
    setStep('code');
  };

  const startOver = () => {
    reset();
    setPhoneEnding(null);
    setWait(0);
    setStep('phone');
  };

  return { step, phoneEnding, wait, send, enterClinicCode, startOver, sending: isLoading, error, reset };
}
