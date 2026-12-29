import { PawPrint } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/** Fills its positioned parent. Without a photo it shows a neutral icon, never another animal. */
export function PetPhoto({
  src,
  alt,
  className,
  priority,
}: {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div
        // Without text it is decoration, and must not be announced as an unnamed image.
        {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
        className="flex h-full w-full items-center justify-center bg-neutral-500/10 text-neutral-400"
      >
        <PawPrint className="h-1/4 w-1/4" />
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      priority={priority}
      className={cn('object-cover', className)}
      unoptimized
    />
  );
}
