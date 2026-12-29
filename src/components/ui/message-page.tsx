import type { ReactNode } from 'react';

/** Full page for a short message and its next steps, such as an error. */
export function MessagePage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-white px-6 py-16 text-center text-neutral-900">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="max-w-md text-neutral-700">{description}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}
