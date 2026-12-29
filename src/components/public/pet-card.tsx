import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { PetPhoto } from '@/components/pets/pet-photo';
import { petLabels } from '@/lib/pet-labels';
import type { PublicPet } from '@/server/queries/public-pets';

/** The photo stays clear: every word goes below it. */
export function PetCard({ pet, priority }: { pet: PublicPet; priority?: boolean }) {
  const labels = petLabels(useTranslations('Common'));

  return (
    <Link
      href={`/pets/${pet.id}`}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-square overflow-hidden">
        <PetPhoto
          src={pet.image}
          alt=""
          priority={priority}
          className="transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <h3 className="truncate font-semibold text-foreground">{pet.name}</h3>
        <p className="text-sm text-muted-foreground">
          {labels.breed(pet.breed)} · {labels.age(pet.birthDate)}
        </p>
        <p className="flex items-start gap-1 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {labels.city(pet.cityName)}
        </p>
      </div>
    </Link>
  );
}
