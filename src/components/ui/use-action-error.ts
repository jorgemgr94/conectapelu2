'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { ActionResult } from '@/lib/action-result';

type Failure = Extract<ActionResult, { ok: false }>;

/**
 * Explains a failed action. With `setError`, field errors also appear next to their field.
 * Call it without a result when the request itself failed, for example without a connection.
 */
export function useActionError() {
  const t = useTranslations('ActionErrors');
  return (failure?: Failure, setError?: (field: string, message: string) => void) => {
    const fields = Object.entries(failure?.fieldErrors ?? {});
    for (const [field, message] of fields) setError?.(field, message);
    toast.error(t(fields.length > 0 ? 'invalid' : (failure?.code ?? 'unexpected')));
  };
}
