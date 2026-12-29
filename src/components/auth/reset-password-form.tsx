'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';
import { AuthMessage, AuthShell } from './auth-shell';

export function ResetPasswordForm() {
  const t = useTranslations('PasswordReset');
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError(t('passwordLength'));
      return;
    }

    if (password !== confirmation) {
      setError(t('passwordMismatch'));
      return;
    }

    setSubmitting(true);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });

      if (updateError) {
        setError(t('updateError'));
        return;
      }

      await supabase.auth.signOut();
      router.replace('/login?passwordReset=success');
    } catch {
      setError(t('updateError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title={t('updateTitle')} description={t('updateDescription')}>
      <form method="post" onSubmit={handleSubmit} className="space-y-5">
        {error && <AuthMessage kind="error">{error}</AuthMessage>}
        <div className="space-y-2">
          <Label htmlFor="password">{t('newPassword')}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-describedby="password-help"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            className="h-11"
            required
          />
          <p id="password-help" className="text-sm text-muted-foreground">
            {t('passwordHelp')}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmation">{t('confirmPassword')}</Label>
          <Input
            id="confirmation"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            minLength={8}
            className="h-11"
            required
          />
        </div>
        <Button type="submit" className="h-11 w-full" disabled={submitting}>
          {t(submitting ? 'updating' : 'updatePassword')}
        </Button>
      </form>
    </AuthShell>
  );
}
