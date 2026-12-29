import 'server-only';

import {
  buildPaginationMeta,
  normalizePagination,
  type PaginatedResult,
  type PaginationOptions,
} from '@/lib/types';

/** Counts first, so a page beyond the end shows the last one instead of an empty list. */
export async function paginate<T>(
  options: PaginationOptions | undefined,
  count: () => Promise<number>,
  fetch: (range: { limit: number; offset: number }) => Promise<T[]>,
): Promise<PaginatedResult<T>> {
  const { page, limit } = normalizePagination(options);
  const total = await count();
  const pagination = buildPaginationMeta(total, {
    page: Math.min(page, Math.max(1, Math.ceil(total / limit))),
    limit,
  });
  return { data: await fetch({ limit, offset: (pagination.page - 1) * limit }), pagination };
}
