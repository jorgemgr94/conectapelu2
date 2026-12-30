import { Bell } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { markNotificationsRead } from '@/app/actions/notifications';
import { ActionButton } from '@/components/ui/action-button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { pageParam } from '@/lib/search-params';
import { requirePageActor } from '@/server/page-access';
import { countUnreadNotifications, listNotifications } from '@/server/queries/notifications';

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePageActor('/user/notifications');
  const { page } = await searchParams;
  const [t, format, { data: notifications, pagination }, unread] = await Promise.all([
    getTranslations('Notifications'),
    getFormatter(),
    listNotifications({ page: pageParam(page), limit: 20 }),
    countUnreadNotifications(),
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
          <p className="text-sm text-neutral-600">{t('unread', { count: unread })}</p>
        </div>
        {unread > 0 && notifications.length > 0 && (
          <ActionButton
            action={markNotificationsRead.bind(null, notifications[0].id)}
            label={t('markRead')}
            success={t('marked')}
          />
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState icon={<Bell />} title={t('empty')}>
          <p className="max-w-md text-sm text-neutral-600">{t('emptyHelp')}</p>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-neutral-100 rounded-xl border bg-white">
          {notifications.map((item) => (
            <li key={item.id} className="flex gap-3 p-4">
              <span
                className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.readAt ? 'bg-transparent' : 'bg-primary-brand'}`}
              >
                {!item.readAt && <span className="sr-only">{t('new')}</span>}
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  className={`text-neutral-900 hover:underline ${item.readAt ? '' : 'font-semibold'}`}
                >
                  {t(`messages.${item.status}`, { pet: item.petName })}
                </Link>
                <p className="text-sm text-neutral-600">
                  {format.dateTime(new Date(item.createdAt), {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
