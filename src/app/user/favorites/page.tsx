import { Heart } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { FavoriteButton } from '@/components/pets/favorite-button';
import { PetPhoto } from '@/components/pets/pet-photo';
import { Button } from '@/components/ui/button';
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
        <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-neutral-200 px-4 py-16 text-center">
          <Heart className="h-10 w-10 text-neutral-400" />
          <h2 className="mt-4 text-lg font-semibold text-neutral-900">{t('empty')}</h2>
          <Button asChild className="mt-4">
            <Link href="/pets">{t('explore')}</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {pets.map((pet) => (
            <li
              key={pet.id}
              className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200/50 bg-white"
            >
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
