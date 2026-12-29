'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Layouts stay mounted while moving between pages, so the bell updates its own count: on each page
 * and when the tab is visible again. Refreshing the whole page instead would also give an open form
 * the newest version of its record, and hide an edit conflict.
 */
export function NotificationBell({ unread: initial }: { unread: number }) {
  const t = useTranslations('Navigation');
  const pathname = usePathname();
  const [latest, setLatest] = useState({ initial, unread: initial });
  // A new value from the server, for example after marking as read, wins over the last answer.
  const unread = latest.initial === initial ? latest.unread : initial;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page is a reason to ask again.
  useEffect(() => {
    const request = new AbortController();
    const update = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const response = await fetch('/user/notifications/count', { signal: request.signal });
        if (response.ok) setLatest({ initial, unread: (await response.json()).unread });
      } catch {
        // Without a connection the last known count stays.
      }
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      request.abort();
      document.removeEventListener('visibilitychange', update);
    };
  }, [pathname, initial]);

  return (
    <Button variant="ghost" size="icon" className="relative" asChild>
      <Link href="/user/notifications" aria-label={t('notifications', { count: unread })}>
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-brand px-1 text-xs font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}
