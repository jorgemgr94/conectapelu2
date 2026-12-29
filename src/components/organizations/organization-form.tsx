'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { createOrganization, updateOrganization } from '@/app/actions/organizations';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useActionError } from '@/components/ui/use-action-error';
import type { Organization } from '@/db/schema';
import { issueCode } from '@/lib/action-result';
import { organizationSchema } from '@/lib/schemas/organization';

type FormInput = z.input<typeof organizationSchema>;
type FormOutput = z.output<typeof organizationSchema>;

export function OrganizationForm({ organization }: { organization?: Organization }) {
  const common = useTranslations('Common');
  const t = useTranslations('Organizations');
  const router = useRouter();
  const showError = useActionError();
  const isEditing = !!organization;

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(organizationSchema, { error: issueCode }),
    defaultValues: {
      name: organization?.name ?? '',
      slug: organization?.slug ?? '',
      description: organization?.description ?? '',
      logo: organization?.logo ?? '',
    },
  });

  async function onSubmit(data: FormOutput) {
    try {
      const result = isEditing
        ? await updateOrganization(organization.id, organization.version, data)
        : await createOrganization(data);
      if (!result.ok) {
        showError(result, (field, message) => form.setError(field as keyof FormInput, { message }));
        return;
      }
      toast.success(t(isEditing ? 'updated' : 'created'));
      router.push(`/admin/organizations/${isEditing ? organization.id : result.data?.id}`);
    } catch {
      showError();
    }
  }

  return (
    <Form {...form}>
      <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('name')}</FormLabel>
              <FormControl>
                <Input placeholder={t('namePlaceholder')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('slug')}</FormLabel>
              <FormControl>
                <Input placeholder={t('slugPlaceholder')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('description')}</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={t('descriptionPlaceholder')}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="logo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('logoUrl')}</FormLabel>
              <FormControl>
                <Input placeholder={t('logoUrlPlaceholder')} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex gap-4">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? t('saving')
              : isEditing
                ? t('updateSubmit')
                : t('createSubmit')}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            {common('cancel')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
