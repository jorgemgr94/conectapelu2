'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { getLoginRedirectPath } from '@/app/actions/auth';
import { AuthMessage, AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getSafeRedirectPath } from '@/lib/auth-redirect';
import { createClient } from '@/lib/supabase/client';

const accessErrors: Record<
  string,
  'accessNotAuthorized' | 'accessUserNotFound' | 'accessInactive' | 'invalidLink' | undefined
> = {
  not_authorized: 'accessNotAuthorized',
  user_not_found: 'accessUserNotFound',
  inactive: 'accessInactive',
  invalid_link: 'invalidLink',
};

function LoginForm() {
  const t = useTranslations('Login');
  const passwordT = useTranslations('Password');
  const emailT = useTranslations('Email');
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectUrl = searchParams.get('redirect');
  const passwordReset = searchParams.get('passwordReset');
  const accessError = accessErrors[searchParams.get('error') ?? ''];

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });

      if (authError) {
        setError(t('invalidCredentials'));
        setLoading(false);
        return;
      }

      const destination = await getLoginRedirectPath();
      // An account without access must not follow the requested address.
      if (destination.startsWith('/login')) setLoading(false);
      router.replace(
        destination.startsWith('/login')
          ? destination
          : getSafeRedirectPath(redirectUrl, destination),
      );
    } catch {
      setError(t('genericError'));
      setLoading(false);
    }
  }

  return (
    <AuthShell title={t('welcome')} description={t('subtitle')}>
      <form method="post" onSubmit={handleLogin} className="space-y-5">
        {passwordReset === 'success' && (
          <AuthMessage kind="success">{t('passwordResetSuccess')}</AuthMessage>
        )}
        {(error || accessError) && (
          <AuthMessage kind="error">{error ?? t(accessError ?? 'genericError')}</AuthMessage>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">{emailT('label')}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={emailT('loginPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11"
            required
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="password">{passwordT('label')}</Label>
            <Link href="/forgot-password" className="text-sm text-brand-subtle hover:underline">
              {t('forgotPassword')}
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11"
            required
          />
        </div>

        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {t(loading ? 'submitting' : 'submit')}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t('noAccount')}{' '}
          <Link
            href={redirectUrl ? `/signup?redirect=${encodeURIComponent(redirectUrl)}` : '/signup'}
            className="font-medium text-brand-subtle hover:underline"
          >
            {t('signUp')}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  const common = useTranslations('Common');

  return (
    <Suspense
      fallback={
        <div className="warm-plum flex min-h-screen items-center justify-center bg-background text-foreground">
          {common('loading')}
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
