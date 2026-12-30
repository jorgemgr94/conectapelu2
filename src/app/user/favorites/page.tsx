import { Heart } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { FavoriteButton } from '@/components/pets/favorite-button';
import { PetPhoto } from '@/components/pets/pet-photo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { petLabels } from '@/lib/pet-labels';
import { pageParam } from '@/lib/search-params';
import { requirePageActor } from '@/server/page-access';
import { hasFavorites, listFavorites } from '@/server/queries/favorites';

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
  // An empty list is a first visit, or every saved pet left the catalog for now.
  const empty = pets.length === 0 && ((await hasFavorites()) ? 'unavailable' : 'first');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
        <p className="text-sm text-neutral-600">{t('subtitle')}</p>
      </div>

      {empty ? (
        <EmptyState icon={<Heart />} title={t(`${empty}.title`)}>
          <p className="max-w-md text-sm text-neutral-600">{t(`${empty}.description`)}</p>
          <Button asChild>
            <Link href="/pets">{t('explore')}</Link>
          </Button>
        </EmptyState>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {pets.map((pet) => (
            <li key={pet.id} className="min-w-0 overflow-hidden rounded-xl border bg-white">
              <div className="relative aspect-[4/3]">
                <PetPhoto src={pet.image} alt={pet.name} />
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <h2 className="truncate text-lg font-semibold text-neutral-900">
                    <Link href={`/pets/${pet.id}`} className="hover:underline">
                      {pet.name}
                    </Link>
                  </h2>
                  <p className="text-sm text-neutral-600">
                    {labels.breed(pet.breed)} · {labels.age(pet.birthDate)}
                  </p>
                </div>
                <FavoriteButton petId={pet.id} saved signedIn className="w-full" />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
