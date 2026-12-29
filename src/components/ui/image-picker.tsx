'use client';

import { ImageIcon } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/images';
import { Label } from './label';

/** Chooses an image and previews it. The form uploads it after saving the record. */
export function ImagePicker({
  label,
  currentUrl,
  onSelect,
}: {
  label: string;
  currentUrl: string | null;
  onSelect: (file: File | null) => void;
}) {
  const t = useTranslations('ImagePicker');
  const errors = useTranslations('FormErrors');
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [tooLarge, setTooLarge] = useState(false);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const select = (file: File | null) => {
    const accepted = file && file.size <= MAX_IMAGE_BYTES ? file : null;
    setTooLarge(!!file && !accepted);
    setPreview(accepted && URL.createObjectURL(accepted));
    onSelect(accepted);
  };

  const shown = preview ?? currentUrl;
  return (
    <div className="flex items-center gap-5">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-neutral-100 text-neutral-400">
        {shown ? (
          <Image src={shown} alt={t('previewAlt')} fill className="object-cover" unoptimized />
        ) : (
          <ImageIcon className="h-8 w-8" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={id}>{label}</Label>
        <input
          id={id}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          aria-describedby={`${id}-help`}
          aria-invalid={tooLarge}
          onChange={(event) => select(event.target.files?.[0] ?? null)}
          className="block w-full text-sm text-neutral-700 file:mr-3 file:rounded-md file:border file:border-neutral-200 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
        <p id={`${id}-help`} className={`text-sm ${tooLarge ? 'text-error' : 'text-neutral-600'}`}>
          {tooLarge ? errors('image_too_large') : t('help')}
        </p>
      </div>
    </div>
  );
}
