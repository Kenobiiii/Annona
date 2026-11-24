// SPDX-License-Identifier: AGPL-3.0-or-later
import type { IconName } from '@/components/Icon';
import type { Tone } from '@/theme';

/** A decorative icon and tint per product category; unknown categories fall back to a basket. */
const CATEGORY_LOOK: Record<string, { icon: IconName; tone: Tone }> = {
  fruit: { icon: 'food-apple-outline', tone: 'success' },
  vegetables: { icon: 'carrot', tone: 'success' },
  grains: { icon: 'grain', tone: 'neutral' },
  legumes: { icon: 'seed-outline', tone: 'neutral' },
  dairy: { icon: 'cheese', tone: 'info' },
  eggs: { icon: 'egg-outline', tone: 'info' },
  meat: { icon: 'food-steak', tone: 'neutral' },
  fish: { icon: 'fish', tone: 'info' },
  oils_fats: { icon: 'bottle-tonic-outline', tone: 'neutral' },
  nuts_seeds: { icon: 'peanut-outline', tone: 'neutral' },
  bakery: { icon: 'baguette', tone: 'neutral' },
  beverages: { icon: 'bottle-soda-outline', tone: 'info' },
  condiments: { icon: 'shaker-outline', tone: 'neutral' },
  prepared: { icon: 'food-takeout-box-outline', tone: 'neutral' },
};

export function categoryLook(category: string | null | undefined): { icon: IconName; tone: Tone } {
  return CATEGORY_LOOK[category ?? ''] ?? { icon: 'basket-outline', tone: 'neutral' };
}
