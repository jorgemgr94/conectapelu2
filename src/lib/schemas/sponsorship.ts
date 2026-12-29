import { z } from 'zod';

/** Whole Mexican pesos per month. */
export const sponsorshipAmount = { min: 50, max: 10_000 };

export const sponsorshipSchema = z.strictObject({
  monthlyAmount: z.int().min(sponsorshipAmount.min).max(sponsorshipAmount.max),
});
