'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { ActionResult } from '@/lib/action-result';
import { Button } from './button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog';
import { useActionError } from './use-action-error';

/**
 * Runs one server action and says how it went. With `confirm`, it asks first: use it for changes
 * that are hard to undo. A Server Component passes the action with its arguments already bound.
 */
export function ActionButton({
  action,
  label,
  success,
  confirm,
  variant = 'outline',
}: {
  action: () => Promise<ActionResult>;
  label: string;
  success: string;
  confirm?: { title: string; description: string };
  variant?: ComponentProps<typeof Button>['variant'];
}) {
  const common = useTranslations('Common');
  const showError = useActionError();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) toast.success(success);
        else showError(result);
      } catch {
        showError();
      }
      setOpen(false);
    });

  return (
    <>
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        onClick={() => (confirm ? setOpen(true) : run())}
      >
        {label}
      </Button>
      {confirm && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{confirm.title}</DialogTitle>
              <DialogDescription>{confirm.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {common('cancel')}
              </Button>
              <Button type="button" disabled={pending} onClick={run}>
                {label}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
