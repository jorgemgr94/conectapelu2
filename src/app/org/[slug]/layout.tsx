import {
  ArrowLeftRight,
  ClipboardList,
  HandHeart,
  LayoutDashboard,
  PawPrint,
  Users,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { PortalShell } from '@/components/portal/portal-shell';
import { hasRole } from '@/lib/organization-roles';
import { requireOrganizationPage } from '@/server/organization-access';
import { countUnreadNotifications } from '@/server/queries/notifications';

interface OrgLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function OrgLayout({ children, params }: OrgLayoutProps) {
  const { slug } = await params;
  const { actor, organization, role } = await requireOrganizationPage(slug);
  const [t, unread] = await Promise.all([
    getTranslations('Navigation'),
    countUnreadNotifications(),
  ]);
  const base = `/org/${organization.slug}`;

  return (
    <PortalShell
      unread={unread}
      user={actor}
      title={organization.name}
      home={`${base}/dashboard`}
      navigation={[
        { name: t('dashboard'), href: `${base}/dashboard`, icon: <LayoutDashboard /> },
        { name: t('pets'), href: `${base}/pets`, icon: <PawPrint /> },
        ...(hasRole(role, 'reviewer')
          ? [
              { name: t('requests'), href: `${base}/requests`, icon: <ClipboardList /> },
              { name: t('sponsorships'), href: `${base}/sponsorships`, icon: <HandHeart /> },
            ]
          : []),
        { name: t('members'), href: `${base}/members`, icon: <Users /> },
        ...(actor.role === 'app_admin'
          ? [{ name: t('goToAdminPortal'), href: '/admin/dashboard', icon: <ArrowLeftRight /> }]
          : []),
      ]}
    >
      {children}
    </PortalShell>
  );
}
