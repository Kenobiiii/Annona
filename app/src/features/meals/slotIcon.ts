// SPDX-License-Identifier: AGPL-3.0-or-later
import type { IconName } from '@/components/Icon';

/** A picture for each meal of the day (decorative). */
const SLOT_ICON: Record<string, IconName> = {
  breakfast: 'coffee-outline',
  lunch: 'silverware-fork-knife',
  snack: 'food-apple-outline',
  dinner: 'weather-night',
};

export const slotIcon = (slot: string): IconName => SLOT_ICON[slot] ?? 'silverware-fork-knife';
