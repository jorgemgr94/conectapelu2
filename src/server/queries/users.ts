import 'server-only';

import { and, count, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { db } from '@/db';
import { type User, usersTable } from '@/db/schema';
import {
  buildPaginationMeta,
  normalizePagination,
  type PaginatedResult,
  type QueryOptions,
} from '@/lib/types';
import { requireAppAdmin } from '../access';
import { containsPattern } from '../search';

export interface UserFilters {
  search?: string;
  role?: 'app_admin' | 'user';
  status?: User['status'];
}

function whereUsers({ search, role, status }: UserFilters) {
  const pattern = search && containsPattern(search);
  return and(
    // Every account that is not an administrator is a regular one, including a retired role value.
    role === 'app_admin' ? eq(usersTable.role, 'app_admin') : undefined,
    role === 'user' ? ne(usersTable.role, 'app_admin') : undefined,
    status && eq(usersTable.status, status),
    pattern
      ? or(
          ilike(usersTable.email, pattern),
          ilike(usersTable.firstName, pattern),
          ilike(usersTable.lastName, pattern),
        )
      : undefined,
  );
}

export async function listUsers(
  options?: QueryOptions<UserFilters>,
): Promise<PaginatedResult<User>> {
  await requireAppAdmin();
  const pagination = normalizePagination(options);
  const where = whereUsers(options?.filters ?? {});

  const [total, data] = await Promise.all([
    db.$count(usersTable, where),
    db
      .select()
      .from(usersTable)
      .where(where)
      .orderBy(desc(usersTable.createdAt), desc(usersTable.id))
      .limit(pagination.limit)
      .offset((pagination.page - 1) * pagination.limit),
  ]);
  return { data, pagination: buildPaginationMeta(total, pagination) };
}

/** Counts every matching person, not only the visible page. */
export async function countUsers(filters: UserFilters = {}) {
  await requireAppAdmin();
  const rows = await db
    .select({ role: usersTable.role, status: usersTable.status, count: count() })
    .from(usersTable)
    .where(whereUsers(filters))
    .groupBy(usersTable.role, usersTable.status);

  const sum = (match: (row: (typeof rows)[number]) => boolean) =>
    rows.filter(match).reduce((total, row) => total + row.count, 0);
  return {
    all: sum(() => true),
    appAdmins: sum((row) => row.role === 'app_admin'),
    active: sum((row) => row.status === 'active'),
    inactive: sum((row) => row.status === 'inactive'),
  };
}

export async function getUser(id: string): Promise<User | null> {
  await requireAppAdmin();
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });
  return user ?? null;
}
