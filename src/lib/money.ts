import type { getFormatter } from 'next-intl/server';

type Formatter = Pick<Awaited<ReturnType<typeof getFormatter>>, 'number'>;

/** Whole Mexican pesos, with the currency visible in every language. */
export const formatPesos = (format: Formatter, amount: number) =>
  `${format.number(amount, { style: 'currency', currency: 'MXN', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 })} MXN`;
