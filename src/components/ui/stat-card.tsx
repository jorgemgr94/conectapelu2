import Link from 'next/link';
import type { ReactNode } from 'react';

/** One real figure. With `href` it opens the list behind the number. */
export function StatCard({
  label,
  value,
  icon,
  href,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  href?: string;
}) {
  const content = (
    <>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary-brand [&_svg]:h-6 [&_svg]:w-6">
        {icon}
      </span>
      <span>
        <span className="block text-2xl font-bold text-neutral-900">{value}</span>
        <span className="block text-sm text-neutral-600">{label}</span>
      </span>
    </>
  );
  const className =
    'flex items-center gap-4 rounded-2xl border border-neutral-200/50 bg-white p-5 shadow-sm';

  if (!href) return <div className={className}>{content}</div>;
  return (
    <Link href={href} className={`${className} transition-colors hover:border-primary-highlight`}>
      {content}
    </Link>
  );
}
