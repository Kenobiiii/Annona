// SPDX-License-Identifier: AGPL-3.0-or-later
import type { IconName } from '@/components/Icon';
import type { Tone } from '@/theme';

/** A decorative icon and hue per product category; unknown categories fall back to a grey basket. */
const CATEGORY_LOOK: Record<string, { icon: IconName; tone: Tone }> = {
  fruit: { icon: 'food-apple-outline', tone: 'pink' },
  vegetables: { icon: 'carrot', tone: 'green' },
  grains: { icon: 'grain', tone: 'amber' },
  legumes: { icon: 'seed-outline', tone: 'coral' },
  dairy: { icon: 'cheese', tone: 'blue' },
  eggs: { icon: 'egg-outline', tone: 'amber' },
  meat: { icon: 'food-steak', tone: 'coral' },
  fish: { icon: 'fish', tone: 'teal' },
  oils_fats: { icon: 'bottle-tonic-outline', tone: 'amber' },
  nuts_seeds: { icon: 'peanut-outline', tone: 'coral' },
  bakery: { icon: 'baguette', tone: 'amber' },
  beverages: { icon: 'bottle-soda-outline', tone: 'blue' },
  condiments: { icon: 'shaker-outline', tone: 'purple' },
  prepared: { icon: 'food-takeout-box-outline', tone: 'purple' },
};

export function categoryLook(category: string | null | undefined): { icon: IconName; tone: Tone } {
  return CATEGORY_LOOK[category ?? ''] ?? { icon: 'basket-outline', tone: 'neutral' };
}
