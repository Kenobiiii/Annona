// SPDX-License-Identifier: AGPL-3.0-or-later
import { categoryLook } from '@/features/products/category';
import { daysBetween, expiryOf } from '@/features/products/expiry';

describe('expiry', () => {
  it('counts calendar days, across months and ignoring a time part', () => {
    expect(daysBetween('2026-11-24', '2026-11-24')).toBe(0);
    expect(daysBetween('2026-11-24', '2026-12-01')).toBe(7);
    expect(daysBetween('2026-11-24', '2026-11-23T23:00:00Z')).toBe(-1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2); // across a DST change
  });

  it('classifies dates: past, within 7 days, later, or none', () => {
    expect(expiryOf('2026-11-23', '2026-11-24')).toEqual({ kind: 'expired', days: -1 });
    expect(expiryOf('2026-11-24', '2026-11-24')).toEqual({ kind: 'soon', days: 0 });
    expect(expiryOf('2026-12-01', '2026-11-24')).toEqual({ kind: 'soon', days: 7 });
    expect(expiryOf('2026-12-02', '2026-11-24')).toEqual({ kind: 'later', days: 8 });
    expect(expiryOf(null, '2026-11-24')).toBeNull();
  });
});

describe('categoryLook', () => {
  it('falls back to a basket for unknown categories', () => {
    expect(categoryLook('vegetables').icon).toBe('carrot');
    expect(categoryLook('something-new')).toEqual({ icon: 'basket-outline', tone: 'neutral' });
    expect(categoryLook(null).icon).toBe('basket-outline');
  });
});
