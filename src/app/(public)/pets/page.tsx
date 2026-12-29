import { Cat, Dog, Search, X } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PublicFooter, PublicHeader } from '@/components/public';
import { PetCard } from '@/components/public/pet-card';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import type { PetFilters, PetSize } from '@/lib/pets';
import { oneOf, pageParam, textParam } from '@/lib/search-params';
import { cn } from '@/lib/utils';
import {
  countPublicPetsBySpecies,
  listPublicCities,
  listPublicPets,
} from '@/server/queries/public-pets';

interface PetsPageProps {
  searchParams: Promise<{
    search?: string;
    type?: string;
    city?: string;
    size?: string;
    page?: string;
  }>;
}

export default async function PublicPetsPage({ searchParams }: PetsPageProps) {
  const [common, t] = await Promise.all([getTranslations('Common'), getTranslations('Pets')]);
  const query = await searchParams;
  const params = {
    search: textParam(query.search),
    type: oneOf(query.type, ['dog', 'cat']),
    city: textParam(query.city),
    size: oneOf(query.size, ['small', 'medium', 'large', 'extra_large']),
  };
  const filters: PetFilters = {
    species: params.type,
    size: params.size,
    cityId: params.city,
    search: params.search,
  };

  const [petsResult, speciesCounts, availableCities] = await Promise.all([
    listPublicPets({ page: pageParam(query.page), limit: 12, filters }),
    countPublicPetsBySpecies(),
    listPublicCities(),
  ]);

  const { data: pets, pagination } = petsResult;

  const petTypes = [
    { name: t('all'), icon: null, value: '', count: speciesCounts.dog + speciesCounts.cat },
    { name: t('dogs'), icon: Dog, value: 'dog', count: speciesCounts.dog },
    { name: t('cats'), icon: Cat, value: 'cat', count: speciesCounts.cat },
  ];

  const sizeFilters: Array<{ label: string; value: PetSize }> = [
    { label: common('pet.small'), value: 'small' },
    { label: common('pet.medium'), value: 'medium' },
    { label: common('pet.large'), value: 'large' },
    { label: common('pet.extraLarge'), value: 'extra_large' },
  ];

  const buildUrl = (updates: Record<string, string | undefined>) => {
    const newParams = new URLSearchParams();
    if (params.search && !('search' in updates)) newParams.set('search', params.search);
    if (params.type && !('type' in updates)) newParams.set('type', params.type);
    if (params.city && !('city' in updates)) newParams.set('city', params.city);
    if (params.size && !('size' in updates)) newParams.set('size', params.size);
    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        newParams.set(key, value);
      }
    }
    const queryString = newParams.toString();
    return queryString ? `/pets?${queryString}` : '/pets';
  };

  const filterClass = (active: boolean) =>
    cn(
      'inline-flex min-h-10 items-center gap-2 border-b-2 px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring',
      active
        ? 'border-brand-subtle font-semibold text-foreground'
        : 'border-transparent text-muted-foreground hover:text-foreground',
    );
  const fieldClass =
    'h-11 w-full rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring';

  return (
    <div className="warm-plum min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main>
        <section className="border-b bg-card py-6">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h1 className="text-2xl font-bold">{t('title')}</h1>
            <form action="/pets" method="GET" className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  name="search"
                  defaultValue={params.search}
                  aria-label={t('searchPlaceholder')}
                  placeholder={t('searchPlaceholder')}
                  className={cn(fieldClass, 'pl-12 pr-4')}
                />
              </div>
              <select
                name="city"
                defaultValue={params.city}
                aria-label={t('city')}
                className={cn(fieldClass, 'px-3 sm:w-56')}
              >
                <option value="">{t('allCities')}</option>
                {availableCities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} ({city.count})
                  </option>
                ))}
              </select>
              {params.type && <input type="hidden" name="type" value={params.type} />}
              {params.size && <input type="hidden" name="size" value={params.size} />}
              <Button type="submit" className="h-11 px-6">
                {common('search')}
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
              <nav aria-label={t('filterByType')} className="flex flex-wrap">
                {petTypes.map((type) => {
                  const active = (params.type ?? '') === type.value;
                  return (
                    <Link
                      key={type.value}
                      href={buildUrl({ type: type.value || undefined })}
                      aria-current={active ? 'true' : undefined}
                      className={filterClass(active)}
                    >
                      {type.icon && <type.icon className="h-4 w-4" aria-hidden="true" />}
                      {type.name} ({type.count})
                    </Link>
                  );
                })}
              </nav>
              <nav aria-label={t('filterBySize')} className="flex flex-wrap">
                {sizeFilters.map((size) => {
                  const active = params.size === size.value;
                  return (
                    <Link
                      key={size.value}
                      // Choosing the active size again removes the filter.
                      href={buildUrl({ size: active ? undefined : size.value })}
                      aria-current={active ? 'true' : undefined}
                      className={filterClass(active)}
                    >
                      {size.label}
                      {active && <X className="h-4 w-4" aria-hidden="true" />}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
          <p className="text-sm text-muted-foreground">{t('found', { count: pagination.total })}</p>
          {pets.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <Search className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-2 text-lg font-semibold">{t('emptyTitle')}</h2>
              <p className="text-sm text-muted-foreground">{t('emptyDescription')}</p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/pets">{t('viewAllPets')}</Link>
              </Button>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {pets.map((pet, index) => (
                <li key={pet.id} className="min-w-0">
                  <PetCard pet={pet} priority={index < 4} />
                </li>
              ))}
            </ul>
          )}
          <Pagination pagination={pagination} itemLabel={t('items')} />
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
