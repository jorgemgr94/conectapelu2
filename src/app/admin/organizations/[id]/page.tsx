import { ArrowLeft, Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { OrganizationStatusActions } from '@/components/organizations/status-actions';
import { OrganizationStatusBadge } from '@/components/organizations/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { requireAdminPage } from '@/server/page-access';
import { getOrganization } from '@/server/queries/organizations';

export default async function OrganizationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const [t, format, organization] = await Promise.all([
    getTranslations('Organizations'),
    getFormatter(),
    getOrganization(id),
  ]);
  if (!organization) notFound();

  const date = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium' });
  const facts = [
    [t('members'), organization.members],
    [t('pets'), organization.pets],
    [t('createdAt'), date(organization.createdAt)],
    [t('updatedAt'), date(organization.updatedAt)],
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/admin/organizations" aria-label={t('backToList')}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold text-neutral-900">{organization.name}</h1>
          <code className="text-sm text-neutral-600">{organization.slug}</code>
        </div>
        <OrganizationStatusBadge status={organization.status} />
      </div>

      <Card>
        <CardContent className="space-y-6 p-6">
          <p className="whitespace-pre-line text-neutral-700">
            {organization.description ?? t('noDescription')}
          </p>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-neutral-600">{label}</dt>
                <dd className="font-semibold text-neutral-900">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-3 border-t border-neutral-100 pt-6">
            <Button asChild>
              <Link href={`/admin/organizations/${organization.id}/edit`}>
                <Pencil /> {t('edit')}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/org/${organization.slug}/dashboard`}>{t('portal')}</Link>
            </Button>
            <OrganizationStatusActions
              organization={{
                id: organization.id,
                name: organization.name,
                status: organization.status,
              }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
