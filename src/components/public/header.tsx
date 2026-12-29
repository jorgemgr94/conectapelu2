import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { LocaleSwitcher } from '@/components/ui/locale-switcher';
import { Logo } from '@/components/ui/logo';
import { getSession } from '@/server/access';

export async function PublicHeader() {
  const [navigation, t, session] = await Promise.all([
    getTranslations('Navigation'),
    getTranslations('Public'),
    getSession(),
  ]);
  const signedIn = session.state === 'active';

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-dark-base/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo size="md" className="[&>div]:hidden sm:[&>div]:flex" />
        <div className="flex items-center gap-3 sm:gap-6">
          <LocaleSwitcher />
          <Link
            href="/pets"
            className="text-sm font-medium text-neutral-400 transition-colors hover:text-white"
          >
            {navigation('adopt')}
          </Link>
          <Button asChild className="bg-gradient-brand text-white hover:opacity-90">
            <Link href={signedIn ? '/user' : '/login'}>
              {signedIn ? navigation('myAccount') : t('signIn')}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
