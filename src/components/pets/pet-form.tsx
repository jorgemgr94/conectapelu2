'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { createPet, updatePet, updatePetImage } from '@/app/actions/pets';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/fields';
import { Form } from '@/components/ui/form';
import { ImagePicker } from '@/components/ui/image-picker';
import { useActionError } from '@/components/ui/use-action-error';
import type { Pet } from '@/db/schema';
import { issueCode } from '@/lib/action-result';
import { petLabels } from '@/lib/pet-labels';
import { petSchema } from '@/lib/schemas/pet';
import type { listCities } from '@/server/queries/cities';

type FormInput = z.input<typeof petSchema>;
type FormOutput = z.output<typeof petSchema>;

export function PetForm({
  slug,
  pet,
  cities,
}: {
  slug: string;
  pet?: Pet;
  cities: Awaited<ReturnType<typeof listCities>>;
}) {
  const common = useTranslations('Common');
  const t = useTranslations('PetForm');
  const labels = petLabels(common);
  const router = useRouter();
  const showError = useActionError();
  const [image, setImage] = useState<File | null>(null);

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(petSchema, { error: issueCode }),
    defaultValues: {
      name: pet?.name ?? '',
      species: pet?.species ?? 'dog',
      breed: pet?.breed ?? '',
      birthDate: pet?.birthDate?.slice(0, 10) ?? '',
      sex: pet?.sex ?? 'unknown',
      size: pet?.size ?? 'medium',
      color: pet?.color ?? '',
      description: pet?.description ?? '',
      temperament: pet?.temperament ?? '',
      origin: pet?.origin ?? 'rescue',
      cityId: pet?.cityId ?? '',
    },
  });

  async function onSubmit(data: FormOutput) {
    try {
      const result = pet
        ? await updatePet(slug, pet.id, pet.version, data)
        : await createPet(slug, data);
      if (!result.ok) {
        showError(result, (field, message) => form.setError(field as keyof FormInput, { message }));
        return;
      }

      // The pet is already saved, so a failed image must not invite creating it again.
      const id = pet?.id ?? result.data?.id;
      if (image) {
        const body = new FormData();
        body.set('image', image);
        const upload = await updatePetImage(slug, id, body).catch(() => null);
        if (!upload?.ok) toast.error(common('imageUploadError'));
      }
      toast.success(t(pet ? 'updated' : 'created'));
      router.push(`/org/${slug}/pets/${id}`);
    } catch {
      showError();
    }
  }

  const { control, formState } = form;
  const options = <T extends string>(values: readonly T[], label: (value: T) => string) =>
    values.map((value) => ({ value, label: label(value) }));

  return (
    <Form {...form}>
      <form method="post" onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-6">
        <ImagePicker label={t('photo')} currentUrl={pet?.image ?? null} onSelect={setImage} />

        <div className="grid items-start gap-6 sm:grid-cols-2">
          <TextField control={control} name="name" label={t('name')} />
          <SelectField
            control={control}
            name="species"
            label={t('species')}
            options={options(['dog', 'cat'], labels.species)}
          />
          <TextField control={control} name="breed" label={t('breed')} help={t('breedHelp')} />
          <TextField
            control={control}
            name="birthDate"
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            label={t('birthDate')}
            help={t('birthDateHelp')}
          />
          <SelectField
            control={control}
            name="sex"
            label={t('sex')}
            options={options(['female', 'male', 'unknown'], labels.sex)}
          />
          <SelectField
            control={control}
            name="size"
            label={t('size')}
            options={options(['small', 'medium', 'large', 'extra_large'], labels.size)}
          />
          <TextField control={control} name="color" label={t('color')} />
          <TextField
            control={control}
            name="temperament"
            label={t('temperament')}
            help={t('temperamentHelp')}
          />
          <SelectField
            control={control}
            name="cityId"
            label={t('city')}
            options={[
              { value: '', label: common('pet.unknownCity') },
              ...cities.map((city) => ({ value: city.id, label: `${city.name}, ${city.state}` })),
            ]}
          />
          <SelectField
            control={control}
            name="origin"
            label={t('origin')}
            options={options(['rescue', 'surrender', 'transfer', 'born_in_care'], (value) =>
              t(value),
            )}
          />
        </div>
        <TextField control={control} name="description" multiline label={t('description')} />

        <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            {common('cancel')}
          </Button>
          <Button type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? t('saving') : t(pet ? 'updateSubmit' : 'createSubmit')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
