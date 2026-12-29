import 'server-only';

import { clientEnv } from '@/env/client';
import { detectImageType, MAX_IMAGE_BYTES } from '@/lib/images';
import { ActionError } from './action';
import { getAdminClient } from './auth-admin';

type Bucket = 'avatars' | 'pet-images';

const publicPrefix = (bucket: Bucket) =>
  `${clientEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/`;

/** Reads and validates the `image` file of a form. */
export async function parseImage(form: unknown) {
  const file = form instanceof FormData ? form.get('image') : null;
  if (!(file instanceof File) || file.size === 0) {
    throw new ActionError('invalid', { image: 'required' });
  }
  if (file.size > MAX_IMAGE_BYTES) throw new ActionError('invalid', { image: 'image_too_large' });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) throw new ActionError('invalid', { image: 'image_type' });
  return { bytes, type };
}

/**
 * Stores the new image, saves its address, and only then removes the previous one, so a failure
 * never leaves the record without an image. Call it after checking access: Storage only accepts
 * writes from the server.
 */
export async function replaceImage({
  bucket,
  ownerId,
  image,
  previousUrl,
  save,
}: {
  bucket: Bucket;
  ownerId: string;
  image: Awaited<ReturnType<typeof parseImage>>;
  previousUrl: string | null;
  save: (url: string) => Promise<void>;
}): Promise<string> {
  const storage = getAdminClient().storage.from(bucket);
  const path = `${ownerId}/${crypto.randomUUID()}.${image.type.slice('image/'.length)}`;

  const { error } = await storage.upload(path, image.bytes, { contentType: image.type });
  if (error) throw error;

  const url = publicPrefix(bucket) + path;
  try {
    await save(url);
  } catch (saveError) {
    await storage.remove([path]);
    throw saveError;
  }

  if (previousUrl?.startsWith(publicPrefix(bucket))) {
    // A leftover file is harmless, so a failed cleanup does not fail the change.
    await storage.remove([decodeURIComponent(previousUrl.slice(publicPrefix(bucket).length))]);
  }
  return url;
}
