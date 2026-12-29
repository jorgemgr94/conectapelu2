import { getTranslations } from 'next-intl/server';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignUpForm } from '@/components/auth/sign-up-form';
import { getSafeRedirectPath } from '@/lib/auth-redirect';

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const { redirect } = await searchParams;
  const t = await getTranslations('SignUp');

  return (
    <AuthShell title={t('title')} description={t('description')}>
      <SignUpForm
        returnTo={getSafeRedirectPath(typeof redirect === 'string' ? redirect : null, '/user')}
      />
    </AuthShell>
  );
}
