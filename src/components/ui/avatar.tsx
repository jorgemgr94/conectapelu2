import Image from 'next/image';
import { cn, getUserInitials } from '@/lib/utils';

/** Photo or initials of a person. Decorative: their name is always next to it. */
export function Avatar({
  user,
  className,
}: {
  user: { firstName: string; lastName: string; email: string; avatar?: string | null };
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-light font-semibold text-primary-dark',
        className,
      )}
    >
      {user.avatar ? (
        <Image src={user.avatar} alt="" fill className="object-cover" unoptimized />
      ) : (
        getUserInitials(user)
      )}
    </span>
  );
}
