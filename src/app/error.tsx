'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { MessagePage } from '@/components/ui/message-page';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('ErrorPages');
  return (
    <MessagePage
      title={t('errorTitle')}
      description={
        error.digest ? t('errorDescriptionWithCode', { code: error.digest }) : t('errorDescription')
      }
    >
      <Button onClick={reset}>{t('retry')}</Button>
      <Button asChild variant="outline">
        <Link href="/">{t('home')}</Link>
      </Button>
    </MessagePage>
  );
}
