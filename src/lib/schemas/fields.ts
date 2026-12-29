import { z } from 'zod';

export const idSchema = z.string().min(1).max(100);

/** Optional text from a form: trims it and stores an empty value as null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const isHttpsUrl = (value: string) => URL.canParse(value) && new URL(value).protocol === 'https:';

export const optionalHttpsUrl = optionalText(2048).refine(
  (value) => value === null || isHttpsUrl(value),
  'invalid_url',
);

/** The version of a record a person started editing. */
export const versionSchema = z.int().min(1);
