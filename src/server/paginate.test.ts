import { expect, it, vi } from 'vitest';
import { paginate } from './paginate';

it.each([
  [1, 0],
  [3, 20],
  [99, 20],
])('page %i of 25 records starts at %i', async (page, offset) => {
  const fetch = vi.fn().mockResolvedValue([]);
  await paginate({ page, limit: 10 }, async () => 25, fetch);
  expect(fetch).toHaveBeenCalledWith({ limit: 10, offset });
});

it('keeps the first page when there are no records', async () => {
  const result = await paginate(
    { page: 4 },
    async () => 0,
    async () => [],
  );
  expect(result.pagination).toMatchObject({ page: 1, total: 0, totalPages: 0, hasPrev: false });
});
