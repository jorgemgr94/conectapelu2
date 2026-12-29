import { getTranslations } from 'next-intl/server';
import { UserForm } from '@/components/admin/user-form';
import { PageHeader } from '@/components/ui/page-header';
import { requireAdminPage } from '@/server/page-access';

export default async function NewUserPage() {
  await requireAdminPage();
  const t = await getTranslations('Users');

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={t('new')}
        subtitle={t('newSubtitle')}
        back={{ href: '/admin/users', label: t('backToList') }}
      />
      <div className="rounded-xl border bg-white p-5 sm:p-6">
        <UserForm />
      </div>
    </div>
  );
}
