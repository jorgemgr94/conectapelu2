'use client';

import { Camera, Eye, EyeOff, Loader2, Mail, MapPin, Phone, User } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { createUser, updateUser, updateUserAvatar } from '@/app/actions/users';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { User as UserType } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/images';

export function UserForm({ user }: { user?: UserType }) {
  const router = useRouter();
  const common = useTranslations('Common');
  const t = useTranslations('UserForm');
  const passwordT = useTranslations('Password');
  const emailT = useTranslations('Email');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEditing = !!user;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatar ?? null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > MAX_IMAGE_BYTES) {
        setError(common('imageTooLarge'));
        return;
      }
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  /** Returns whether the image was stored. The rest of the account is already saved. */
  const uploadAvatar = async (userId: string): Promise<boolean> => {
    if (!avatarFile) return true;
    setUploadingAvatar(true);
    try {
      const form = new FormData();
      form.set('image', avatarFile);
      return (await updateUserAvatar(userId, form)).ok;
    } catch {
      return false;
    } finally {
      setUploadingAvatar(false);
    }
  };

  const describeFailure = (
    result: Extract<ActionResult, { ok: false }>,
    fallback: 'createError' | 'updateError',
  ) => {
    if (result.fieldErrors?.email === 'taken') return t('emailTaken');
    if (Object.values(result.fieldErrors ?? {}).includes('own_account')) return t('ownAccount');
    return t(fallback);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const firstName = formData.get('firstName') as string;
    const lastName = formData.get('lastName') as string;
    const phone = formData.get('phone') as string;
    const address = formData.get('address') as string;
    const role = formData.get('role') as 'app_admin' | 'user';
    const status = formData.get('status') as 'active' | 'inactive';

    try {
      if (isEditing) {
        // UPDATE MODE
        const result = await updateUser(user.id, {
          firstName,
          lastName,
          phone,
          address,
          role,
          status,
        });

        if (!result.ok) {
          setError(describeFailure(result, 'updateError'));
          setLoading(false);
          return;
        }

        if (!(await uploadAvatar(user.id))) {
          setError(common('imageUploadError'));
          return;
        }

        toast.success(t('updated'));
      } else {
        // CREATE MODE
        const email = formData.get('email') as string;
        const password = formData.get('password') as string;

        const result = await createUser({
          email,
          password,
          firstName,
          lastName,
          phone,
          address,
          role,
          status,
        });

        if (!result.ok) {
          setError(describeFailure(result, 'createError'));
          setLoading(false);
          return;
        }

        // The account exists at this point, so a failed image must not invite creating it again.
        if (!(await uploadAvatar(result.data.id))) toast.error(common('imageUploadError'));

        toast.success(t('created'));
      }

      router.push('/admin/users');
      router.refresh();
    } catch {
      setError(isEditing ? t('updateError') : t('createError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-error/20 bg-error-light p-4 text-sm text-error">
          {error}
        </div>
      )}

      {/* Avatar Upload */}
      <div className="flex items-center gap-6">
        <div className="relative">
          <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-gradient-brand text-white shadow-lg">
            {avatarPreview ? (
              <Image
                src={avatarPreview}
                alt={t('avatarPreviewAlt')}
                fill
                className="object-cover"
                unoptimized
              />
            ) : (
              <User className="h-10 w-10" />
            )}
          </div>
          <button
            type="button"
            aria-label={t('changeAvatar')}
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-neutral-600 shadow-md transition-colors hover:bg-neutral-50"
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_TYPES.join(',')}
            onChange={handleAvatarChange}
            className="hidden"
          />
        </div>
        <div>
          <p className="font-medium text-neutral-900">{t('avatar')}</p>
          <p className="text-sm text-neutral-500">{t('avatarHelp')}</p>
          {avatarFile && <p className="mt-1 text-xs text-success">{t('newImageSelected')}</p>}
        </div>
      </div>

      {/* Form Fields - Row 1: Name */}
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="firstName">{t('firstName')} *</Label>
          <Input
            id="firstName"
            name="firstName"
            placeholder={t('firstNamePlaceholder')}
            defaultValue={user?.firstName ?? ''}
            required
            className="h-11"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastName">{t('lastName')} *</Label>
          <Input
            id="lastName"
            name="lastName"
            placeholder={t('lastNamePlaceholder')}
            defaultValue={user?.lastName ?? ''}
            required
            className="h-11"
          />
        </div>
      </div>

      {/* Row 2: Email & Password (password only for create) */}
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="email">
            {emailT('label')} {!isEditing && '*'}
          </Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              id="email"
              name="email"
              type="email"
              placeholder={emailT('userPlaceholder')}
              defaultValue={user?.email ?? ''}
              disabled={isEditing}
              required={!isEditing}
              className={`h-11 pl-10 ${isEditing ? 'bg-neutral-100 cursor-not-allowed' : ''}`}
            />
          </div>
          {isEditing && <p className="text-xs text-neutral-500">{emailT('locked')}</p>}
        </div>

        {!isEditing ? (
          <div className="space-y-2">
            <Label htmlFor="password">{passwordT('label')} *</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                required
                minLength={8}
                className="h-11 pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? passwordT('hide') : passwordT('show')}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-neutral-500">{passwordT('minimumLength')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="status">{t('status')} *</Label>
            <select
              id="status"
              name="status"
              defaultValue={user?.status ?? 'active'}
              required
              className="flex h-11 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-highlight focus-visible:ring-offset-2"
            >
              <option value="active">{common('active')}</option>
              <option value="inactive">{common('inactive')}</option>
            </select>
          </div>
        )}
      </div>

      {/* Row 3: Phone & Role */}
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="phone">{t('phone')}</Label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder={t('phonePlaceholder')}
              defaultValue={user?.phone ?? ''}
              className="h-11 pl-10"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="role">{t('role')} *</Label>
          <select
            id="role"
            name="role"
            defaultValue={user?.role === 'app_admin' ? 'app_admin' : 'user'}
            required
            className="flex h-11 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-highlight focus-visible:ring-offset-2"
          >
            <option value="user">{t('regularUser')}</option>
            <option value="app_admin">{t('appAdmin')}</option>
          </select>
        </div>
      </div>

      {/* Status (only for create, since it's in row 2 for edit) */}
      {!isEditing && (
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="status">{t('status')} *</Label>
            <select
              id="status"
              name="status"
              defaultValue="active"
              required
              className="flex h-11 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-highlight focus-visible:ring-offset-2"
            >
              <option value="active">{common('active')}</option>
              <option value="inactive">{common('inactive')}</option>
            </select>
          </div>
          <div /> {/* Empty space for grid alignment */}
        </div>
      )}

      {/* Address */}
      <div className="space-y-2">
        <Label htmlFor="address">{t('address')}</Label>
        <div className="relative">
          <MapPin className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <textarea
            id="address"
            name="address"
            rows={2}
            placeholder={t('addressPlaceholder')}
            defaultValue={user?.address ?? ''}
            className="flex w-full rounded-md border border-neutral-200 bg-white pl-10 pr-3 py-2 text-sm ring-offset-white placeholder:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-highlight focus-visible:ring-offset-2"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-6">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>
          {common('cancel')}
        </Button>
        <Button
          type="submit"
          className="bg-gradient-brand text-white hover:opacity-90"
          disabled={loading || uploadingAvatar}
        >
          {loading || uploadingAvatar ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {uploadingAvatar ? t('uploadingPhoto') : isEditing ? t('updating') : t('creating')}
            </>
          ) : isEditing ? (
            t('updateSubmit')
          ) : (
            t('createSubmit')
          )}
        </Button>
      </div>
    </form>
  );
}
