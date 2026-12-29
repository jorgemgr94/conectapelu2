import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { MessagePage } from '@/components/ui/message-page';

export default async function NotFound() {
  const t = await getTranslations('ErrorPages');
  return (
    <MessagePage title={t('notFoundTitle')} description={t('notFoundDescription')}>
      <Button asChild>
        <Link href="/">{t('home')}</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/pets">{t('pets')}</Link>
      </Button>
    </MessagePage>
  );
}
