import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { UserForm } from '@/components/admin/user-form';
import { PageHeader } from '@/components/ui/page-header';
import { requireAdminPage } from '@/server/page-access';
import { getUser } from '@/server/queries/users';

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const t = await getTranslations('Users');
  const { id } = await params;
  const user = await getUser(id);

  if (!user) {
    notFound();
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={t('edit')}
        subtitle={`${user.firstName} ${user.lastName} (${user.email})`}
        back={{ href: '/admin/users', label: t('backToList') }}
      />
      <div className="rounded-xl border bg-white p-5 sm:p-6">
        <UserForm user={user} />
      </div>
    </div>
  );
}
