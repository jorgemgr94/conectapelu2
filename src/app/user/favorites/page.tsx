import { Heart } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { FavoriteButton } from '@/components/pets/favorite-button';
import { FavoriteStatusBadge } from '@/components/pets/favorite-status-badge';
import { PetPhoto } from '@/components/pets/pet-photo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { petLabels } from '@/lib/pet-labels';
import { pageParam } from '@/lib/search-params';
import { requirePageActor } from '@/server/page-access';
import { listFavorites } from '@/server/queries/favorites';

export default async function FavoritesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePageActor('/user/favorites');
  const { page } = await searchParams;
  const [common, t, { data: pets, pagination }] = await Promise.all([
    getTranslations('Common'),
    getTranslations('Favorites'),
    listFavorites({ page: pageParam(page), limit: 12 }),
  ]);
  const labels = petLabels(common);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
        <p className="text-sm text-neutral-600">{t('subtitle')}</p>
      </div>

      {pets.length === 0 ? (
        <EmptyState icon={<Heart />} title={t('empty')}>
          <p className="max-w-md text-sm text-neutral-600">{t('emptyHelp')}</p>
          <Button asChild>
            <Link href="/pets">{t('explore')}</Link>
          </Button>
        </EmptyState>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {pets.map((pet) => (
            <li
              key={pet.id}
              className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white"
            >
              <div className="relative aspect-[4/3]">
                <PetPhoto src={pet.details?.image ?? null} alt={pet.details ? pet.name : ''} />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <h2 className="truncate text-lg font-semibold text-neutral-900">
                    {pet.status === 'available' ? (
                      <Link href={`/pets/${pet.id}`} className="hover:underline">
                        {pet.name}
                      </Link>
                    ) : (
                      pet.name
                    )}
                  </h2>
                  {pet.details && (
                    <p className="text-sm text-neutral-600">
                      {labels.breed(pet.details.breed)} · {labels.age(pet.details.birthDate)}
                    </p>
                  )}
                </div>
                <div>
                  <FavoriteStatusBadge status={pet.status} />
                </div>
                <FavoriteButton petId={pet.id} saved signedIn className="mt-auto w-full" />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
