'use client';

import { Loader2, Trash2, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { addMember, changeMemberRole, removeMember } from '@/app/actions/members';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ActionResult } from '@/lib/action-result';
import { type OrganizationRole, organizationRoles } from '@/lib/organization-roles';

const selectClass =
  'h-9 rounded-md border border-input bg-white px-2 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-highlight disabled:opacity-50';

const failureKeys = {
  account_not_found: 'accountNotFound',
  already_member: 'alreadyMember',
  last_admin: 'lastAdmin',
} as const;

function useFailureMessage() {
  const t = useTranslations('OrgMembers');
  return (result: Extract<ActionResult, { ok: false }>) => {
    const [code] = Object.values(result.fieldErrors ?? {});
    return t(failureKeys[code as keyof typeof failureKeys] ?? 'changeError');
  };
}

function useRoleLabels(): Record<OrganizationRole, string> {
  const t = useTranslations('OrgMembers');
  return { member: t('memberRole'), reviewer: t('reviewer'), org_admin: t('admin') };
}

export function AddMemberForm({ slug }: { slug: string }) {
  const t = useTranslations('OrgMembers');
  const emailT = useTranslations('Email');
  const labels = useRoleLabels();
  const describeFailure = useFailureMessage();
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (data: FormData) =>
    startTransition(async () => {
      setError(null);
      const result = await addMember(slug, { email: data.get('email'), role: data.get('role') });
      if (!result.ok) {
        setError(describeFailure(result));
        return;
      }
      form.current?.reset();
      toast.success(t('added'));
    });

  return (
    <form
      ref={form}
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
      className="rounded-xl border bg-white p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="member-email">{emailT('label')}</Label>
          <Input
            id="member-email"
            name="email"
            type="email"
            required
            placeholder={emailT('userPlaceholder')}
            aria-describedby={error ? 'member-error' : 'member-help'}
            aria-invalid={error ? true : undefined}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="member-role">{t('role')}</Label>
          <select
            id="member-role"
            name="role"
            defaultValue="member"
            className={`${selectClass} w-full`}
          >
            {organizationRoles.map((role) => (
              <option key={role} value={role}>
                {labels[role]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <UserPlus />}
          {t('add')}
        </Button>
      </div>
      {error ? (
        <p id="member-error" role="alert" className="mt-2 text-sm text-error">
          {error}
        </p>
      ) : (
        <p id="member-help" className="mt-2 text-sm text-neutral-500">
          {t('addHelp')}
        </p>
      )}
    </form>
  );
}

export function MemberControls({
  slug,
  member,
}: {
  slug: string;
  member: { id: string; name: string; role: OrganizationRole };
}) {
  const t = useTranslations('OrgMembers');
  const common = useTranslations('Common');
  const labels = useRoleLabels();
  const describeFailure = useFailureMessage();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>, success: string) =>
    startTransition(async () => {
      const result = await action();
      setConfirming(false);
      if (result.ok) toast.success(success);
      else toast.error(describeFailure(result));
    });

  return (
    <div className="flex items-center gap-1">
      <select
        aria-label={t('roleOf', { name: member.name })}
        value={member.role}
        disabled={pending}
        onChange={(event) => {
          const role = event.target.value;
          run(() => changeMemberRole(slug, member.id, role), t('roleChanged'));
        }}
        className={selectClass}
      >
        {organizationRoles.map((role) => (
          <option key={role} value={role}>
            {labels[role]}
          </option>
        ))}
      </select>
      <Button
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label={t('removeName', { name: member.name })}
        onClick={() => setConfirming(true)}
        className="text-neutral-500 hover:bg-[var(--error-100)] hover:text-error"
      >
        <Trash2 />
      </Button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('removeName', { name: member.name })}</DialogTitle>
            <DialogDescription>{t('removeHelp')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {common('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => removeMember(slug, member.id), t('removed'))}
            >
              {t('remove')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
