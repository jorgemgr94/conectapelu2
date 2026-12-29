import { ClipboardList, HandHeart, Heart, Home, PawPrint } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { PortalShell } from '@/components/portal/portal-shell';
import { getSession } from '@/server/access';
import { countUnreadNotifications } from '@/server/queries/notifications';

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  // Each page redirects visitors itself, because only the page knows the address to return to.
  if (session.state !== 'active') return children;
  const [t, unread] = await Promise.all([
    getTranslations('Navigation'),
    countUnreadNotifications(),
  ]);

  return (
    <PortalShell
      unread={unread}
      user={session.actor}
      title={t('myAccount')}
      home="/"
      navigation={[
        { name: t('home'), href: '/user', icon: <Home />, exact: true },
        { name: t('requests'), href: '/user/requests', icon: <ClipboardList /> },
        { name: t('sponsorships'), href: '/user/sponsorships', icon: <HandHeart /> },
        { name: t('favorites'), href: '/user/favorites', icon: <Heart /> },
        { name: t('adopt'), href: '/pets', icon: <PawPrint /> },
      ]}
    >
      {children}
    </PortalShell>
  );
}
