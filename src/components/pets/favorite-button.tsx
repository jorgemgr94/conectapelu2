'use client';

import { Heart } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { setFavorite } from '@/app/actions/favorites';
import { Button } from '@/components/ui/button';
import { useActionError } from '@/components/ui/use-action-error';
import { cn } from '@/lib/utils';

/** Visitors are sent to sign in and come back to the pet. */
export function FavoriteButton({
  petId,
  saved,
  signedIn,
  className,
}: {
  petId: string;
  saved: boolean;
  signedIn: boolean;
  className?: string;
}) {
  const t = useTranslations('Favorites');
  const showError = useActionError();
  const [shown, setShown] = useOptimistic(saved);
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Button asChild variant="outline" className={className}>
        <Link href={`/login?redirect=${encodeURIComponent(`/pets/${petId}`)}`}>
          <Heart /> {t('save')}
        </Link>
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          setShown(!saved);
          try {
            const result = await setFavorite(petId, !saved);
            if (!result.ok) showError(result);
          } catch {
            showError();
          }
        })
      }
    >
      <Heart className={cn(shown && 'fill-current text-secondary-highlight')} />
      {t(shown ? 'remove' : 'save')}
    </Button>
  );
}
