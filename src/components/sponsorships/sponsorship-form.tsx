'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { sponsorPet } from '@/app/actions/sponsorships';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Form } from '@/components/ui/form';
import { useActionError } from '@/components/ui/use-action-error';
import { issueCode } from '@/lib/action-result';
import { sponsorshipAmount, sponsorshipSchema } from '@/lib/schemas/sponsorship';

// The input gives text. The action only accepts a number.
const formSchema = z.object({
  monthlyAmount: z.coerce.number<string>().pipe(sponsorshipSchema.shape.monthlyAmount),
});

export function SponsorshipForm({ petId }: { petId: string }) {
  const t = useTranslations('Sponsorship');
  const router = useRouter();
  const showError = useActionError();
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema, { error: issueCode }),
    defaultValues: { monthlyAmount: '200' },
  });

  async function onSubmit(data: z.output<typeof formSchema>) {
    try {
      const result = await sponsorPet(petId, data);
      if (!result.ok) {
        showError(result);
        return;
      }
      toast.success(t('saved'));
      router.push('/user/sponsorships');
    } catch {
      showError();
    }
  }

  return (
    <Form {...form}>
      <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <TextField
          control={form.control}
          name="monthlyAmount"
          type="number"
          label={t('amount')}
          help={t('amountHelp', sponsorshipAmount)}
        />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t('submit')}
        </Button>
      </form>
    </Form>
  );
}
