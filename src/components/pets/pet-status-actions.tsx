'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { changePetStatus, setPetArchived } from '@/app/actions/pets';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useActionError } from '@/components/ui/use-action-error';
import type { ActionResult } from '@/lib/action-result';
import type { PetStatus } from '@/lib/pets';

type Change = PetStatus | 'archive';

export function PetStatusActions({
  slug,
  pet,
  next,
  canArchive,
}: {
  slug: string;
  pet: { id: string; name: string; archived: boolean };
  next: readonly PetStatus[];
  canArchive: boolean;
}) {
  const t = useTranslations('PetActions');
  const common = useTranslations('Common');
  const showError = useActionError();
  const [confirming, setConfirming] = useState<Change | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) toast.success(t('saved'));
        else showError(result);
      } catch {
        showError();
      }
      setConfirming(null);
    });
  const apply = (change: Change) =>
    run(() =>
      change === 'archive'
        ? setPetArchived(slug, pet.id, true)
        : changePetStatus(slug, pet.id, change),
    );

  if (pet.archived) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-neutral-100 p-4">
        <p className="flex-1 text-sm text-neutral-800">{t('archivedNotice')}</p>
        {canArchive && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => run(() => setPetArchived(slug, pet.id, false))}
          >
            {t('restore')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {next.map((status) => (
        <Button
          key={status}
          variant="outline"
          disabled={pending}
          // These two are hard to undo, so they ask first.
          onClick={() =>
            status === 'adopted' || status === 'deceased' ? setConfirming(status) : apply(status)
          }
        >
          {t(status)}
        </Button>
      ))}
      {canArchive && (
        <Button variant="ghost" disabled={pending} onClick={() => setConfirming('archive')}>
          {t('archive')}
        </Button>
      )}

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmTitle', { name: pet.name })}</DialogTitle>
            <DialogDescription>
              {confirming === 'archive'
                ? t('archiveHelp')
                : t(confirming === 'deceased' ? 'deceasedHelp' : 'adoptedHelp')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)}>
              {common('cancel')}
            </Button>
            <Button disabled={pending} onClick={() => confirming && apply(confirming)}>
              {confirming && t(confirming)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
