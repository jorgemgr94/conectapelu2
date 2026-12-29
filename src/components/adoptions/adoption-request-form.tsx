'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { submitAdoptionRequest } from '@/app/actions/adoption-requests';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/fields';
import { Form } from '@/components/ui/form';
import { useActionError } from '@/components/ui/use-action-error';
import { issueCode } from '@/lib/action-result';
import { adoptionHomes, adoptionRequestSchema } from '@/lib/schemas/adoption-request';

type FormData = z.output<typeof adoptionRequestSchema>;

export function AdoptionRequestForm({
  petId,
  petName,
  phone,
}: {
  petId: string;
  petName: string;
  phone: string;
}) {
  const t = useTranslations('AdoptionRequest');
  const router = useRouter();
  const showError = useActionError();
  const form = useForm<FormData>({
    resolver: zodResolver(adoptionRequestSchema, { error: issueCode }),
    defaultValues: { phone, home: 'house', hasOtherPets: false, message: '' },
  });

  async function onSubmit(data: FormData) {
    try {
      const result = await submitAdoptionRequest(petId, data);
      if (!result.ok) {
        // A conflict is about the pet, not about a field on screen.
        if (result.code === 'conflict') showError(result);
        else showError(result, (field, message) => form.setError(field as 'phone', { message }));
        return;
      }
      toast.success(t('sent'));
      router.push('/user/requests');
    } catch {
      showError();
    }
  }

  return (
    <Form {...form}>
      <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <TextField
          control={form.control}
          name="phone"
          type="tel"
          label={t('phone')}
          help={t('phoneHelp')}
          autoComplete="tel"
        />
        <SelectField
          control={form.control}
          name="home"
          label={t('home')}
          options={adoptionHomes.map((value) => ({ value, label: t(`homes.${value}`) }))}
        />
        <label className="flex items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary-brand"
            {...form.register('hasOtherPets')}
          />
          {t('hasOtherPets')}
        </label>
        <TextField
          control={form.control}
          name="message"
          multiline
          label={t('message', { name: petName })}
          help={t('messageHelp')}
        />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t(form.formState.isSubmitting ? 'sending' : 'submit')}
        </Button>
      </form>
    </Form>
  );
}
