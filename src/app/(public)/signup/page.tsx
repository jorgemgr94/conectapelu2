import { getTranslations } from 'next-intl/server';
import { SignUpForm } from '@/components/public/sign-up-form';
import { LocaleSwitcher } from '@/components/ui/locale-switcher';
import { Logo } from '@/components/ui/logo';
import { getSafeRedirectPath } from '@/lib/auth-redirect';

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const { redirect } = await searchParams;
  const t = await getTranslations('SignUp');

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-br from-neutral-50 via-white to-primary-light/20 p-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <div className="rounded-2xl bg-dark-base px-3 py-2">
            <Logo size="md" />
          </div>
          <LocaleSwitcher />
        </div>
        <div className="rounded-3xl border border-neutral-200/70 bg-white p-6 shadow-xl shadow-primary-brand/5 sm:p-8">
          <h1 className="text-3xl font-bold text-neutral-900">{t('title')}</h1>
          <p className="mb-6 mt-2 text-neutral-600">{t('description')}</p>
          <SignUpForm
            returnTo={getSafeRedirectPath(typeof redirect === 'string' ? redirect : null, '/user')}
          />
        </div>
      </div>
    </main>
  );
}
