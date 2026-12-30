import { Info } from 'lucide-react';

/** A fact that changes how to read the page. */
export function Notice({ children }: { children: string }) {
  return (
    <p className="flex gap-3 rounded-2xl bg-info-light p-4 text-sm text-neutral-800">
      <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}
