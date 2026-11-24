// SPDX-License-Identifier: AGPL-3.0-or-later

/** Days the pantry warns ahead of a best-before date (a display choice, not a food-safety rule). */
export const EXPIRY_WARNING_DAYS = 7;

export type Expiry =
  | { kind: 'expired'; days: number }
  | { kind: 'soon'; days: number }
  | { kind: 'later'; days: number };

/** Whole calendar days from ``today`` to ``date`` (both ``YYYY-MM-DD``; a time part is ignored). */
export function daysBetween(today: string, date: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(date) - utc(today)) / 86_400_000);
}

/** How close an item is to its date; ``null`` when it has none. */
export function expiryOf(expiresAt: string | null | undefined, today: string): Expiry | null {
  if (!expiresAt) return null;
  const days = daysBetween(today, expiresAt);
  if (days < 0) return { kind: 'expired', days };
  if (days <= EXPIRY_WARNING_DAYS) return { kind: 'soon', days };
  return { kind: 'later', days };
}
