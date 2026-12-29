import { Building2, LayoutDashboard, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { PortalShell } from '@/components/portal/portal-shell';
import { requireAdminPage } from '@/server/page-access';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireAdminPage();
  const t = await getTranslations('Navigation');

  return (
    <PortalShell
      user={actor}
      title={t('adminPortal')}
      home="/admin/dashboard"
      navigation={[
        { name: t('dashboard'), href: '/admin/dashboard', icon: <LayoutDashboard /> },
        { name: t('organizations'), href: '/admin/organizations', icon: <Building2 /> },
        { name: t('users'), href: '/admin/users', icon: <Users /> },
      ]}
    >
      {children}
    </PortalShell>
  );
}
