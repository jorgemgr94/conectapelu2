import { Building2, ExternalLink, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { OrganizationStatusBadge } from '@/components/organizations/status-badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import type { PaginatedResult } from '@/lib/types';
import type { OrganizationWithTotals } from '@/server/queries/organizations';

export function OrganizationsGrid({
  data: { data: organizations, pagination },
  hasFilters = false,
}: {
  data: PaginatedResult<OrganizationWithTotals>;
  /** Whether a filter explains an empty list. */
  hasFilters?: boolean;
}) {
  const format = useFormatter();
  const t = useTranslations('Organizations');

  if (organizations.length === 0) {
    return <EmptyState icon={<Building2 />} title={t(hasFilters ? 'empty' : 'createFirst')} />;
  }

  return (
    <div className="space-y-6">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {organizations.map((org) => (
          <li key={org.id} className="flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-semibold text-neutral-900">
                  <Link
                    href={`/admin/organizations/${org.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {org.name}
                  </Link>
                </h2>
                <p className="line-clamp-2 text-sm text-neutral-600">
                  {org.description ?? org.slug}
                </p>
                <p className="text-sm text-neutral-600">
                  {t('createdOn', {
                    date: format.dateTime(new Date(org.createdAt), { dateStyle: 'medium' }),
                  })}
                </p>
              </div>
              <OrganizationStatusBadge status={org.status} />
            </div>
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
              <dl className="flex gap-6 text-sm">
                <div>
                  <dt className="text-neutral-600">{t('members')}</dt>
                  <dd className="font-semibold tabular-nums text-neutral-900">{org.members}</dd>
                </div>
                <div>
                  <dt className="text-neutral-600">{t('pets')}</dt>
                  <dd className="font-semibold tabular-nums text-neutral-900">{org.pets}</dd>
                </div>
              </dl>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" asChild>
                  <Link
                    href={`/org/${org.slug}/dashboard`}
                    aria-label={t('openPortal', { name: org.name })}
                  >
                    <ExternalLink />
                  </Link>
                </Button>
                <Button variant="ghost" size="icon" asChild>
                  <Link
                    href={`/admin/organizations/${org.id}/edit`}
                    aria-label={t('editName', { name: org.name })}
                  >
                    <Pencil />
                  </Link>
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
