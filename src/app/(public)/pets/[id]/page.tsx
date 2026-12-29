import {
  ArrowLeft,
  Calendar,
  Cat,
  Dog,
  HandHeart,
  MapPin,
  PawPrint,
  Ruler,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { FavoriteButton } from '@/components/pets/favorite-button';
import { PetPhoto } from '@/components/pets/pet-photo';
import { PublicFooter, PublicHeader } from '@/components/public';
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
    listFeaturedPets(3, { species: pet.species, excludeId: pet.id }),
    getSession(),
    isFavorite(pet.id),
    hasOpenRequest(pet.id),
    isSponsoring(pet.id),
  ]);
  const labels = petLabels(common);

  const infoCards = [
    { icon: Calendar, label: t('age'), value: labels.age(pet.birthDate) },
    { icon: Ruler, label: t('size'), value: labels.size(pet.size) },
    { icon: User, label: t('sex'), value: labels.sex(pet.sex) },
    { icon: MapPin, label: t('location'), value: labels.city(pet.cityName) },
  ];

  return (
    <div className="min-h-screen bg-gradient-dark-page">
      <PublicHeader />

      <div className="mx-auto max-w-7xl px-6 pt-6">
        <Link
          href="/pets"
          className="inline-flex items-center gap-2 text-sm text-neutral-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
      </div>

      <section className="py-8">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="relative aspect-square overflow-hidden rounded-3xl border border-white/10">
                <PetPhoto src={pet.image} alt={pet.name} priority />
                <div className="absolute inset-0 bg-linear-to-t from-dark-base/60 via-transparent to-transparent" />

                <div className="absolute left-4 top-4 flex gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
                    {pet.species === 'dog' ? (
                      <Dog className="h-4 w-4" />
                    ) : (
                      <Cat className="h-4 w-4" />
                    )}
                    {labels.species(pet.species)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h1 className="text-4xl font-bold text-white lg:text-5xl">{pet.name}</h1>
                    <p className="mt-2 text-lg text-neutral-400">{labels.breed(pet.breed)}</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand text-white">
                    <PawPrint className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">{t('adoptionBy')}</p>
                    <p className="font-medium text-white">{pet.organizationName}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button asChild className="bg-gradient-brand text-white hover:opacity-90">
                  <Link href={requested ? '/user/requests' : `/user/adopt/${pet.id}`}>
                    {t(requested ? 'viewRequest' : 'adopt')}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href={sponsoring ? '/user/sponsorships' : `/user/sponsor/${pet.id}`}>
                    <HandHeart /> {t(sponsoring ? 'viewSponsorship' : 'sponsor')}
                  </Link>
                </Button>
                <FavoriteButton
                  petId={pet.id}
                  saved={favorite}
                  signedIn={session.state === 'active'}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {infoCards.map((card) => (
                  <div
                    key={card.label}
                    className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center"
                  >
                    <card.icon className="mx-auto h-5 w-5 text-primary-highlight" />
                    <p className="mt-2 text-sm text-neutral-500">{card.label}</p>
                    <p className="font-semibold text-white">{card.value}</p>
                  </div>
                ))}
              </div>

              {pet.description && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold text-white">
                    {t('about', { name: pet.name })}
                  </h2>
                  <p className="leading-relaxed text-neutral-400">{pet.description}</p>
                </div>
              )}

              {pet.temperament && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold text-white">{t('personality')}</h2>
                  <div className="flex flex-wrap gap-2">
                    {pet.temperament.split(',').map((trait) => (
                      <span
                        key={trait}
                        className="rounded-full bg-primary-highlight/10 px-4 py-1.5 text-sm font-medium text-primary-highlight"
                      >
                        {trait.trim()}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {pet.color && (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                  <p className="text-neutral-500">{t('color')}</p>
                  <p className="font-medium text-white">{pet.color}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {similarPets.length > 0 && (
        <section className="border-t border-white/5 py-12">
          <div className="mx-auto max-w-7xl px-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-white">
                {pet.species === 'dog' ? t('similarDogs') : t('similarCats')}
              </h2>
              <Link
                href={`/pets?type=${pet.species}`}
                className="text-sm font-medium text-primary-highlight hover:text-primary-highlight-light"
              >
                {t('viewAll')}
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {similarPets.map((similarPet) => (
                <Link
                  key={similarPet.id}
                  href={`/pets/${similarPet.id}`}
                  className="group overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03] transition-all hover:border-primary-highlight/30 hover:bg-white/[0.05]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <PetPhoto
                      src={similarPet.image}
                      alt={similarPet.name}
                      className="transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-dark-base/80 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3">
                      <h3 className="text-lg font-bold text-white">{similarPet.name}</h3>
                      <p className="text-sm text-neutral-300">
                        {labels.breed(similarPet.breed)} · {labels.age(similarPet.birthDate)}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <PublicFooter />
    </div>
  );
}
