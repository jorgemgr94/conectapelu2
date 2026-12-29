import { getTranslations } from 'next-intl/server';
import { OrganizationForm } from '@/components/organizations/organization-form';
import { PageHeader } from '@/components/ui/page-header';
import { requireAdminPage } from '@/server/page-access';

export default async function NewOrganizationPage() {
  await requireAdminPage();
  const t = await getTranslations('Organizations');

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={t('create')}
        subtitle={t('createSubtitle')}
        back={{ href: '/admin/organizations', label: t('backToList') }}
      />
      <div className="rounded-xl border bg-white p-5 sm:p-6">
        <OrganizationForm />
      </div>
    </div>
  );
}
