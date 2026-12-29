'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { createUser, updateUser, updateUserAvatar } from '@/app/actions/users';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/fields';
import { Form } from '@/components/ui/form';
import { ImagePicker } from '@/components/ui/image-picker';
import { useActionError } from '@/components/ui/use-action-error';
import type { User } from '@/db/schema';
import { issueCode } from '@/lib/action-result';
import { createUserSchema, updateUserSchema } from '@/lib/schemas/user';

type FormInput = z.input<typeof createUserSchema>;

export function UserForm({ user }: { user?: User }) {
  const common = useTranslations('Common');
  const t = useTranslations('UserForm');
  const passwordT = useTranslations('Password');
  const emailT = useTranslations('Email');
  const router = useRouter();
  const showError = useActionError();
  const [image, setImage] = useState<File | null>(null);

  const profile = {
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    phone: user?.phone ?? '',
    address: user?.address ?? '',
    role: user?.role === 'app_admin' ? ('app_admin' as const) : ('user' as const),
    status: user?.status ?? ('active' as const),
  };
  // Editing uses a subset of the fields: the email and password are not part of it.
  const schema = user ? updateUserSchema : createUserSchema;
  const form = useForm<FormInput>({
    resolver: zodResolver(schema as typeof createUserSchema, {
      error: issueCode,
    }) as Resolver<FormInput>,
    defaultValues: user ? profile : { ...profile, email: '', password: '' },
  });

  async function onSubmit(data: FormInput) {
    try {
      const result = user ? await updateUser(user.id, user.version, data) : await createUser(data);
      if (!result.ok) {
        showError(result, (field, message) => form.setError(field as keyof FormInput, { message }));
        return;
      }

      // The person is already saved, so a failed image must not invite creating them again.
      if (image) {
        const body = new FormData();
        body.set('image', image);
        const upload = await updateUserAvatar(user?.id ?? result.data?.id, body).catch(() => null);
        if (!upload?.ok) toast.error(common('imageUploadError'));
      }
      toast.success(t(user ? 'updated' : 'created'));
      router.push('/admin/users');
    } catch {
      showError();
    }
  }

  const { control, formState } = form;
  return (
    <Form {...form}>
      <form method="post" onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-6">
        <ImagePicker label={t('avatar')} currentUrl={user?.avatar ?? null} onSelect={setImage} />

        <div className="grid items-start gap-6 sm:grid-cols-2">
          <TextField control={control} name="firstName" label={t('firstName')} />
          <TextField control={control} name="lastName" label={t('lastName')} />
          {!user && (
            <>
              <TextField
                control={control}
                name="email"
                type="email"
                label={emailT('label')}
                placeholder={emailT('userPlaceholder')}
              />
              <TextField
                control={control}
                name="password"
                type="password"
                autoComplete="new-password"
                label={passwordT('label')}
                help={passwordT('minimumLength')}
              />
            </>
          )}
          <TextField control={control} name="phone" type="tel" label={t('phone')} />
          <SelectField
            control={control}
            name="role"
            label={t('role')}
            options={[
              { value: 'user', label: t('regularUser') },
              { value: 'app_admin', label: t('appAdmin') },
            ]}
          />
          <SelectField
            control={control}
            name="status"
            label={t('status')}
            options={[
              { value: 'active', label: common('active') },
              { value: 'inactive', label: common('inactive') },
            ]}
          />
        </div>
        <TextField
          control={control}
          name="address"
          multiline
          label={t('address')}
          placeholder={t('addressPlaceholder')}
        />

        <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            {common('cancel')}
          </Button>
          <Button type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? t('saving') : t(user ? 'updateSubmit' : 'createSubmit')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
