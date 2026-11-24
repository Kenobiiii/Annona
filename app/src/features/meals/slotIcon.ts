// SPDX-License-Identifier: AGPL-3.0-or-later
import type { IconName } from '@/components/Icon';
import type { Hue } from '@/theme';

/** A picture and a hue for each meal of the day (decorative). */
const SLOT_LOOK: Record<string, { icon: IconName; hue: Hue }> = {
  breakfast: { icon: 'coffee-outline', hue: 'amber' },
  lunch: { icon: 'silverware-fork-knife', hue: 'green' },
  snack: { icon: 'food-apple-outline', hue: 'pink' },
  dinner: { icon: 'weather-night', hue: 'purple' },
};

const FALLBACK = { icon: 'silverware-fork-knife' as IconName, hue: 'green' as Hue };

export const slotIcon = (slot: string): IconName => (SLOT_LOOK[slot] ?? FALLBACK).icon;
export const slotHue = (slot: string): Hue => (SLOT_LOOK[slot] ?? FALLBACK).hue;
