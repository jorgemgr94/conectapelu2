import {
  ArrowLeft,
  Calendar,
  HandHeart,
  MapPin,
  Palette,
  PawPrint,
  Ruler,
  Smile,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { FavoriteButton } from '@/components/pets/favorite-button';
import { PetPhoto } from '@/components/pets/pet-photo';
import { PublicFooter, PublicHeader } from '@/components/public';
import { PetCard } from '@/components/public/pet-card';
import { Button } from '@/components/ui/button';
import { petLabels } from '@/lib/pet-labels';
import { getSession } from '@/server/access';
import { hasOpenRequest } from '@/server/queries/adoption-requests';
import { isFavorite } from '@/server/queries/favorites';
import { getPublicPet, listFeaturedPets } from '@/server/queries/public-pets';
import { isSponsoring } from '@/server/queries/sponsorships';

export default async function PetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [common, t] = await Promise.all([getTranslations('Common'), getTranslations('PetDetail')]);
  const { id } = await params;
  const pet = await getPublicPet(id);

  if (!pet) {
    notFound();
  }

  const [similarPets, session, favorite, requested, sponsoring] = await Promise.all([
    listFeaturedPets(4, { species: pet.species, excludeId: pet.id }),
    getSession(),
    isFavorite(pet.id),
    hasOpenRequest(pet.id),
    isSponsoring(pet.id),
  ]);
  const labels = petLabels(common);

  const facts = [
    { icon: Calendar, label: t('age'), value: labels.age(pet.birthDate) },
    { icon: Ruler, label: t('size'), value: labels.size(pet.size) },
    { icon: PawPrint, label: t('sex'), value: labels.sex(pet.sex) },
    { icon: MapPin, label: t('location'), value: labels.city(pet.cityName) },
    ...(pet.color ? [{ icon: Palette, label: t('color'), value: pet.color }] : []),
    ...(pet.temperament ? [{ icon: Smile, label: t('personality'), value: pet.temperament }] : []),
  ];

  return (
    <div className="warm-plum min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main>
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
          <Button asChild variant="ghost" className="-ml-3 text-muted-foreground">
            <Link href="/pets">
              <ArrowLeft aria-hidden="true" /> {t('back')}
            </Link>
          </Button>

          <div className="mt-4 grid gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="relative aspect-square overflow-hidden rounded-xl border">
              <PetPhoto src={pet.image} alt={pet.name} priority />
            </div>

            <div>
              <h1 className="break-words text-3xl font-bold lg:text-4xl">{pet.name}</h1>
              <p className="mt-2 text-muted-foreground">
                {labels.species(pet.species)} · {labels.breed(pet.breed)}
              </p>
              <p className="mt-1 text-muted-foreground">
                {t('adoptionBy')}{' '}
                <span className="font-medium text-foreground">{pet.organizationName}</span>
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href={requested ? '/user/requests' : `/user/adopt/${pet.id}`}>
                    {t(requested ? 'viewRequest' : 'adopt')}
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href={sponsoring ? '/user/sponsorships' : `/user/sponsor/${pet.id}`}>
                    <HandHeart aria-hidden="true" /> {t(sponsoring ? 'viewSponsorship' : 'sponsor')}
                  </Link>
                </Button>
                <FavoriteButton
                  petId={pet.id}
                  saved={favorite}
                  signedIn={session.state === 'active'}
                  className="h-10"
                />
              </div>

              <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-y py-6">
                {facts.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}
                    </dt>
                    <dd className="mt-1 break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>

              {pet.description && (
                <div className="mt-6">
                  <h2 className="text-lg font-semibold">{t('about', { name: pet.name })}</h2>
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
                    {pet.description}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {similarPets.length > 0 && (
          <section className="border-t bg-card py-12">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold">
                  {pet.species === 'dog' ? t('similarDogs') : t('similarCats')}
                </h2>
                <Button asChild variant="link" className="px-0 text-brand-subtle">
                  <Link href={`/pets?type=${pet.species}`}>{t('viewAll')}</Link>
                </Button>
              </div>
              <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
                {similarPets.map((similarPet) => (
                  <li key={similarPet.id} className="min-w-0">
                    <PetCard pet={similarPet} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
