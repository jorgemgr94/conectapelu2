import { ArrowRight, Cat, ClipboardList, Dog, PawPrint, Users } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PublicFooter, PublicHeader } from '@/components/public';
import { PetCard } from '@/components/public/pet-card';
import { Button } from '@/components/ui/button';
import {
  countPublicOrganizations,
  countPublicPetsBySpecies,
  listFeaturedPets,
} from '@/server/queries/public-pets';

export default async function HomePage() {
  const [t, featuredPets, counts, organizations] = await Promise.all([
    getTranslations('Home'),
    listFeaturedPets(6),
    countPublicPetsBySpecies(),
    countPublicOrganizations(),
  ]);

  const filters = [
    { href: '/pets?type=dog', icon: Dog, label: t('dogs') },
    { href: '/pets?type=cat', icon: Cat, label: t('cats') },
    { href: '/pets?size=small', icon: PawPrint, label: t('small') },
    { href: '/pets?size=medium', icon: PawPrint, label: t('medium') },
  ];
  const benefits = [
    { icon: PawPrint, label: t('petManagement') },
    { icon: Users, label: t('collaborativeTeam') },
    { icon: ClipboardList, label: t('adoptionTracking') },
  ];

  return (
    <div className="warm-plum min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main>
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:pb-20 lg:pt-16">
          <h1 className="mx-auto max-w-2xl text-balance text-center text-3xl font-bold leading-tight sm:text-4xl lg:text-[2.75rem]">
            {t('heroTitle')} <span className="text-brand-subtle">{t('heroHighlight')}</span>
          </h1>

          <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {featuredPets.map((pet, index) => (
              <li key={pet.id} className="min-w-0">
                <PetCard pet={pet} priority={index < 2} />
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col items-center gap-6">
            <nav aria-label={t('browse')} className="flex flex-wrap justify-center gap-x-2 gap-y-1">
              {filters.map(({ href, icon: Icon, label }) => (
                <Button key={href} asChild variant="ghost" className="text-muted-foreground">
                  <Link href={href}>
                    <Icon aria-hidden="true" /> {label}
                  </Link>
                </Button>
              ))}
            </nav>
            <Button asChild size="lg">
              <Link href="/pets">
                {t('viewAll')} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {t('availablePets', { count: counts.dog + counts.cat })} ·{' '}
              {t('organizations', { count: organizations })}
            </p>
          </div>
        </section>

        <section className="border-t bg-card py-16 lg:py-20">
          <div className="mx-auto grid max-w-5xl gap-10 px-4 sm:px-6 lg:grid-cols-[3fr_2fr] lg:items-center">
            <div>
              <p className="text-sm font-medium text-brand-subtle">{t('mission')}</p>
              <h2 className="mt-2 text-balance text-2xl font-bold lg:text-3xl">{t('why')}</h2>
              <p className="mt-4 text-muted-foreground">{t('missionDescription')}</p>
              <p className="mt-4 text-muted-foreground">{t('missionDescriptionTwo')}</p>
            </div>
            <dl className="grid grid-cols-2 divide-x rounded-xl border">
              {[
                { icon: Cat, label: t('cats'), count: counts.cat },
                { icon: Dog, label: t('dogs'), count: counts.dog },
              ].map(({ icon: Icon, label, count }) => (
                <div key={label} className="flex flex-col-reverse items-center gap-1 p-6">
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                  </dt>
                  <dd className="text-3xl font-bold">{count}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="border-t py-16 lg:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <p className="text-sm font-medium text-brand-subtle">{t('forOrganizations')}</p>
            <h2 className="mt-2 max-w-2xl text-balance text-2xl font-bold lg:text-3xl">
              {t('organizationTitle')}
            </h2>
            <p className="mt-4 max-w-2xl text-muted-foreground">{t('organizationDescription')}</p>
            <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              {benefits.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-brand-subtle" aria-hidden="true" /> {label}
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="lg" className="mt-8">
              <Link href="/login">{t('organizationSignIn')}</Link>
            </Button>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
