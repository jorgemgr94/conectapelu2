import type { useTranslations } from 'next-intl';
import { getPetAge, type PetSex, type PetSize, type PetSpecies } from './pets';

/** Translated names for pet values. Pass the `Common` translator of a page or component. */
export function petLabels(common: ReturnType<typeof useTranslations<'Common'>>) {
  return {
    age: (birthDate: string | null) => {
      const age = getPetAge(birthDate);
      if (!age) return common('pet.unknownAge');
      return common(age.unit === 'month' ? 'pet.month' : 'pet.year', { count: age.count });
    },
    species: (species: PetSpecies) => common(species === 'dog' ? 'pet.dog' : 'pet.cat'),
    sex: (sex: PetSex) =>
      common(({ male: 'pet.male', female: 'pet.female', unknown: 'pet.unknownSex' } as const)[sex]),
    size: (size: PetSize) =>
      common(
        (
          {
            small: 'pet.small',
            medium: 'pet.medium',
            large: 'pet.large',
            extra_large: 'pet.extraLarge',
          } as const
        )[size],
      ),
    breed: (breed: string | null) => breed ?? common('pet.unknownBreed'),
    city: (city: string | null) => city ?? common('pet.unknownCity'),
  };
}
