import { Users } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AddMemberForm, MemberControls } from '@/components/org/member-controls';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { ClearFilters, FilterBar } from '@/components/ui/filter-bar';
import { hasRole, organizationRoles } from '@/lib/organization-roles';
import { oneOf, textParam } from '@/lib/search-params';
import { getUserDisplayName } from '@/lib/utils';
import { requireOrganizationPage } from '@/server/organization-access';
import { listMembers } from '@/server/queries/members';

const roleLabels = { org_admin: 'admin', reviewer: 'reviewer', member: 'memberRole' } as const;

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ search?: string; role?: string }>;
}) {
  const { slug } = await params;
  const { organization, role: actorRole } = await requireOrganizationPage(slug);
  const canManage = hasRole(actorRole, 'org_admin');
  const query = await searchParams;
  const search = textParam(query.search);
  const role = oneOf(query.role, organizationRoles);
  const [t, format, { members, counts }] = await Promise.all([
    getTranslations('OrgMembers'),
    getFormatter(),
    listMembers(slug, { search, role }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
        <p className="text-sm text-neutral-600">
          {t('organizationSubtitle', { organization: organization.name })}
        </p>
      </div>

      {canManage && <AddMemberForm slug={slug} />}

      <FilterBar
        search={search}
        searchLabel={t('searchPlaceholder')}
        selects={[
          {
            name: 'role',
            label: t('role'),
            value: role,
            options: [
              { value: '', label: t('allRoles'), count: counts.all },
              { value: 'org_admin', label: t('admins'), count: counts.org_admin },
              { value: 'reviewer', label: t('reviewers'), count: counts.reviewer },
              { value: 'member', label: t('membersPlural'), count: counts.member },
            ],
          },
        ]}
      />

      {members.length === 0 ? (
        <EmptyState icon={<Users />} title={t(search || role ? 'empty' : 'none')}>
          {(search || role) && <ClearFilters href={`/org/${slug}/members`} />}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {members.map((member) => {
            const name = getUserDisplayName(member.user);
            return (
              <li
                key={member.id}
                className="flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-4"
              >
                <div className="flex items-start gap-3">
                  <Avatar user={member.user} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-neutral-900">{name}</h2>
                    <p className="truncate text-sm text-neutral-600">{member.user.email}</p>
                    <p className="text-sm text-neutral-600">
                      {t('joinedOn', {
                        date: format.dateTime(new Date(member.createdAt), { dateStyle: 'medium' }),
                      })}
                    </p>
                  </div>
                </div>
                <div className="mt-auto border-t border-neutral-100 pt-3">
                  {canManage ? (
                    <MemberControls
                      slug={slug}
                      member={{ id: member.id, name, role: member.role }}
                    />
                  ) : (
                    <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-800">
                      {t(roleLabels[member.role])}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
