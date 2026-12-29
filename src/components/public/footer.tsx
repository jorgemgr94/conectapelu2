import { useTranslations } from 'next-intl';
import { Logo } from '@/components/ui/logo';

export function PublicFooter() {
  const t = useTranslations('Public');

  return (
    <footer className="warm-plum border-t bg-background py-12 text-foreground">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <Logo size="md" href={null} />
          <p className="text-sm text-muted-foreground">{t('copyright')}</p>
        </div>
      </div>
    </footer>
  );
}
