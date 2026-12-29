'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { PaginationMeta } from '@/lib/types';
import { Button } from './button';

/** Page links that keep the other address parameters. Shows nothing for a single page. */
export function Pagination({
  pagination: { page: currentPage, totalPages, hasNext, hasPrev, total, limit },
  itemLabel,
}: {
  pagination: PaginationMeta;
  itemLabel?: string;
}) {
  const pathname = usePathname();
  const t = useTranslations('Common');
  const searchParams = useSearchParams();

  const createPageUrl = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', page.toString());
    return `${pathname}?${params.toString()}`;
  };

  if (totalPages <= 1) return null;

  const pages: (number | 'ellipsis-start' | 'ellipsis-end')[] = [];
  const showPages = 5;
  const halfShow = Math.floor(showPages / 2);

  let startPage = Math.max(1, currentPage - halfShow);
  let endPage = Math.min(totalPages, currentPage + halfShow);

  if (currentPage - halfShow < 1) {
    endPage = Math.min(totalPages, endPage + (halfShow - currentPage + 1));
  }
  if (currentPage + halfShow > totalPages) {
    startPage = Math.max(1, startPage - (currentPage + halfShow - totalPages));
  }

  if (startPage > 1) {
    pages.push(1);
    if (startPage > 2) pages.push('ellipsis-start');
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  if (endPage < totalPages) {
    if (endPage < totalPages - 1) pages.push('ellipsis-end');
    pages.push(totalPages);
  }

  return (
    <nav aria-label={t('pagination')} className="flex flex-wrap items-center justify-center gap-2">
      {hasPrev && (
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link href={createPageUrl(currentPage - 1)}>
            <ChevronLeft className="h-4 w-4" />
            {t('previous')}
          </Link>
        </Button>
      )}

      <div className="flex items-center gap-1">
        {pages.map((page) =>
          page === 'ellipsis-start' || page === 'ellipsis-end' ? (
            <span key={page} className="px-2 text-neutral-400">
              ...
            </span>
          ) : (
            <Button
              asChild
              key={page}
              variant={page === currentPage ? 'default' : 'outline'}
              size="sm"
              className={`min-w-[40px] ${
                page === currentPage ? 'bg-primary-brand text-white hover:bg-primary-dark' : ''
              }`}
            >
              <Link
                href={createPageUrl(page)}
                aria-current={page === currentPage ? 'page' : undefined}
              >
                {page}
              </Link>
            </Button>
          ),
        )}
      </div>

      {hasNext && (
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link href={createPageUrl(currentPage + 1)}>
            {t('next')}
            <ChevronRight className="h-4 w-4" />
          </Link>
        </Button>
      )}

      {total > 0 && (
        <p className="ml-4 text-sm text-neutral-500">
          {t('showing', {
            from: (currentPage - 1) * limit + 1,
            to: Math.min(currentPage * limit, total),
            total,
            items: itemLabel ?? t('items'),
          })}
        </p>
      )}
    </nav>
  );
}
