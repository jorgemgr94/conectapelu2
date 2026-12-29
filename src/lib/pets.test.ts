import { describe, expect, it } from 'vitest';
import { getPetAge } from './pets';

const today = new Date(2026, 5, 15);

describe('getPetAge', () => {
  it.each([
    ['2025-07-20', { count: 10, unit: 'month' }],
    ['2025-06-16', { count: 11, unit: 'month' }],
    ['2025-06-15', { count: 1, unit: 'year' }],
    ['2023-12-31 00:00:00', { count: 2, unit: 'year' }],
    ['2026-06-10', { count: 0, unit: 'month' }],
    [null, null],
  ] as const)('%s', (birthDate, age) => {
    expect(getPetAge(birthDate, today)).toEqual(age);
  });
});
