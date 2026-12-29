'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { getLoginRedirectPath } from '@/app/actions/auth';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Form } from '@/components/ui/form';
import { issueCode } from '@/lib/action-result';
import { signUpSchema } from '@/lib/schemas/user';
import { createClient } from '@/lib/supabase/client';

export function SignUpForm({ returnTo }: { returnTo: string }) {
  const t = useTranslations('SignUp');
  const emailT = useTranslations('Email');
  const passwordT = useTranslations('Password');
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof signUpSchema>, unknown, z.output<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema, { error: issueCode }),
    defaultValues: { firstName: '', lastName: '', email: '', password: '' },
  });

  async function onSubmit({ email, password, ...names }: z.output<typeof signUpSchema>) {
    setError(null);
    try {
      const callback = new URL('/auth/callback', window.location.origin);
      callback.searchParams.set('next', returnTo);
      const { data, error: authError } = await createClient().auth.signUp({
        email,
        password,
        // The server reads only these names when it creates the profile.
        options: { data: names, emailRedirectTo: callback.toString() },
      });
      if (authError) {
        if (authError.code === 'weak_password') form.setError('password', { message: 'invalid' });
        else setError(t(authError.code === 'user_already_exists' ? 'accountExists' : 'error'));
        return;
      }
      // Without a session, the project asks for the email to be confirmed first.
      if (!data.session) {
        setSent(true);
        return;
      }
      const destination = await getLoginRedirectPath();
      router.replace(destination === '/user' ? returnTo : destination);
    } catch {
      setError(t('error'));
    }
  }

  const loginLink = (
    <Link
      href={returnTo === '/user' ? '/login' : `/login?redirect=${encodeURIComponent(returnTo)}`}
      className="font-medium text-primary-brand hover:text-primary-dark"
    >
      {t('signIn')}
    </Link>
  );

  if (sent) {
    return (
      <div className="space-y-5">
        <output className="block rounded-xl border border-success/20 bg-success-light p-4 text-sm text-success-dark">
          {t('confirmEmail')}
        </output>
        <p className="text-sm">{loginLink}</p>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-error/20 bg-error-light p-4 text-sm text-error"
          >
            {error}
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            control={form.control}
            name="firstName"
            label={t('firstName')}
            autoComplete="given-name"
          />
          <TextField
            control={form.control}
            name="lastName"
            label={t('lastName')}
            autoComplete="family-name"
          />
        </div>
        <TextField
          control={form.control}
          name="email"
          type="email"
          label={emailT('label')}
          autoComplete="email"
        />
        <TextField
          control={form.control}
          name="password"
          type="password"
          label={passwordT('label')}
          help={passwordT('minimumLength')}
          autoComplete="new-password"
        />
        <Button type="submit" className="h-11 w-full" disabled={form.formState.isSubmitting}>
          {t(form.formState.isSubmitting ? 'submitting' : 'submit')}
        </Button>
        <p className="text-center text-sm text-neutral-600">
          {t('haveAccount')} {loginLink}
        </p>
      </form>
    </Form>
  );
}
