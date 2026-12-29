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
  const fieldT = useTranslations('FormErrors');
  return (failure?: Failure, setError?: (field: string, message: string) => void) => {
    const fields = Object.entries(failure?.fieldErrors ?? {});
    for (const [field, message] of fields) setError?.(field, message);
    // Without fields on screen, such as a button, the reason itself is the message.
    const reason = setError ? undefined : (fields[0]?.[1] as 'invalid' | undefined);
    if (reason && fieldT.has(reason)) toast.error(fieldT(reason));
    else toast.error(t(fields.length > 0 ? 'invalid' : (failure?.code ?? 'unexpected')));
  };
}
