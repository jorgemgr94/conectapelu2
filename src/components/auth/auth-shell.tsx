import type { ReactNode } from 'react';
import { LocaleSwitcher } from '@/components/ui/locale-switcher';
import { Logo } from '@/components/ui/logo';
import { cn } from '@/lib/utils';

/** Frame shared by every screen about entering or recovering an account. */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="warm-plum flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-16 items-center justify-between gap-3 border-b px-4 sm:px-6">
        <Logo size="md" />
        <LocaleSwitcher />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-xl border bg-card p-6 sm:p-8">
          <h1 className="text-balance text-2xl font-bold">{title}</h1>
          <p className="mb-6 mt-2 text-muted-foreground">{description}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Result of the last attempt. Errors interrupt a screen reader; good news waits its turn. */
export function AuthMessage({ kind, children }: { kind: 'error' | 'success'; children: string }) {
  const className = cn(
    'block rounded-lg p-4 text-sm',
    kind === 'error' ? 'bg-error-light text-error-dark' : 'bg-success-light text-success-dark',
  );
  if (kind === 'success') return <output className={className}>{children}</output>;
  return (
    <div role="alert" className={className}>
      {children}
    </div>
  );
}
