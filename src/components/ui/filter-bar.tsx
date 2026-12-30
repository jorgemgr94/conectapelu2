import { Search } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from './button';

export interface FilterSelect {
  name: string;
  label: string;
  value: string | undefined;
  /** Use an empty value for the option that does not filter. */
  options: { value: string; label: string; count?: number }[];
}

/** Search and filters kept in the address. A plain form, so it works on any screen size. */
export function FilterBar({
  search,
  searchLabel,
  selects = [],
}: {
  search: string | undefined;
  searchLabel: string;
  selects?: FilterSelect[];
}) {
  const t = useTranslations('Common');

  return (
    <form className="flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row sm:flex-wrap">
      <div className="relative min-w-52 flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
        <input
          type="search"
          name="search"
          defaultValue={search}
          aria-label={searchLabel}
          placeholder={searchLabel}
          className="h-10 w-full rounded-lg border border-input bg-white pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-primary-highlight"
        />
      </div>
      {selects.map((select) => (
        <select
          key={select.name}
          name={select.name}
          defaultValue={select.value ?? ''}
          aria-label={select.label}
          className="h-10 rounded-lg border border-input bg-white px-3 text-sm text-neutral-900 focus-visible:outline-2 focus-visible:outline-primary-highlight"
        >
          {select.options.map(({ value, label, count }) => (
            <option key={value} value={value}>
              {count === undefined ? label : `${label} (${count})`}
            </option>
          ))}
        </select>
      ))}
      <Button type="submit" variant="outline" className="h-10">
        {t('applyFilters')}
      </Button>
    </form>
  );
}

/** The way out when the filters leave nothing. */
export function ClearFilters({ href }: { href: string }) {
  const t = useTranslations('Common');
  return (
    <Button asChild variant="outline">
      <Link href={href}>{t('clearFilters')}</Link>
    </Button>
  );
}
