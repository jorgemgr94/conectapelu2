'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { setOrganizationStatus } from '@/app/actions/organizations';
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
import type { Organization } from '@/db/schema';

export function OrganizationStatusActions({
  organization,
}: {
  organization: Pick<Organization, 'id' | 'name' | 'status'>;
}) {
  const t = useTranslations('Organizations');
  const common = useTranslations('Common');
  const showError = useActionError();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (status: 'active' | 'suspended') =>
    startTransition(async () => {
      try {
        const result = await setOrganizationStatus(organization.id, status);
        if (result.ok) toast.success(t('statusChanged'));
        else showError(result);
      } catch {
        showError();
      }
      setConfirming(false);
    });

  if (organization.status !== 'active') {
    return (
      <Button variant="outline" disabled={pending} onClick={() => change('active')}>
        {t(organization.status === 'pending' ? 'approve' : 'reactivate')}
      </Button>
    );
  }

  return (
    <>
      <Button variant="outline" onClick={() => setConfirming(true)}>
        {t('suspend')}
      </Button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('suspendName', { name: organization.name })}</DialogTitle>
            <DialogDescription>{t('suspendHelp')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {common('cancel')}
            </Button>
            <Button variant="destructive" disabled={pending} onClick={() => change('suspended')}>
              {t('suspend')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
