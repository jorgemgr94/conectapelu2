import type { ReactNode } from 'react';

/** What a list shows when it has nothing, with an optional next step. */
export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed border-neutral-200 px-4 py-16 text-center [&>svg]:h-10 [&>svg]:w-10 [&>svg]:text-neutral-400">
      {icon}
      <h2 className="text-lg font-semibold text-neutral-900">{title}</h2>
      {children}
    </div>
  );
}
