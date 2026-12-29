'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { AuthMessage, AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';

function ForgotPasswordForm() {
  const t = useTranslations('PasswordReset');
  const emailT = useTranslations('Email');
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get('error') === 'invalid_link' ? t('invalidLink') : null,
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      callbackUrl.searchParams.set('next', '/reset-password');

      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: callbackUrl.toString(),
      });

      if (resetError) {
        setError(t('requestError'));
        return;
      }

      setSent(true);
    } catch {
      setError(t('requestError'));
    } finally {
      setSubmitting(false);
    }
  }

  const backLink = (
    <p className="text-center text-sm">
      <Link href="/login" className="font-medium text-brand-subtle hover:underline">
        {t('backToLogin')}
      </Link>
    </p>
  );

  return (
    <AuthShell title={t('requestTitle')} description={t('requestDescription')}>
      {sent ? (
        <div className="space-y-5">
          <AuthMessage kind="success">{t('emailSent')}</AuthMessage>
          {backLink}
        </div>
      ) : (
        <form method="post" onSubmit={handleSubmit} className="space-y-5">
          {error && <AuthMessage kind="error">{error}</AuthMessage>}
          <div className="space-y-2">
            <Label htmlFor="email">{emailT('label')}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={emailT('loginPlaceholder')}
              className="h-11"
              required
            />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={submitting}>
            {t(submitting ? 'sending' : 'sendLink')}
          </Button>
          {backLink}
        </form>
      )}
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  const common = useTranslations('Common');

  return (
    <Suspense
      fallback={
        <div className="warm-plum flex min-h-screen items-center justify-center bg-background text-foreground">
          {common('loading')}
        </div>
      }
    >
      <ForgotPasswordForm />
    </Suspense>
  );
}
