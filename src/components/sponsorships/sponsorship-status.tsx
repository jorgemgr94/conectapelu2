import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { sponsorshipStatusEnum } from '@/db/schema';

type SponsorshipStatus = (typeof sponsorshipStatusEnum.enumValues)[number];

const styles: Record<SponsorshipStatus, string> = {
  active: 'bg-success-light text-success-dark',
  cancelled: 'bg-neutral-100 text-neutral-700',
  ended: 'bg-neutral-200 text-neutral-800',
};

export function SponsorshipStatusBadge({ status }: { status: SponsorshipStatus }) {
  const t = useTranslations('SponsorshipStatus');
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {t(status)}
    </span>
  );
}

/** Must appear wherever an amount does: nobody should think they paid or received money. */
export function NoChargeNotice({ children }: { children: string }) {
  return (
    <p className="flex gap-3 rounded-2xl bg-info-light p-4 text-sm text-neutral-800">
      <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}
