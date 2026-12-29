import { AdminShell } from '@/components/admin';
import { requireAdminPage } from '@/server/page-access';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireAdminPage();
  return <AdminShell user={actor}>{children}</AdminShell>;
}
