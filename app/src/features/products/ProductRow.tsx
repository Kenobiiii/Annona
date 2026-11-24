// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Schemas } from '@/api/client';
import { IconBadge } from '@/components/IconBadge';
import { ListRow } from '@/components/ListRow';
import { categoryLook } from '@/features/products/category';
import { formatMoney, t } from '@/i18n';

export function priceLine(item: Schemas['ProductOut']): string | null {
  if (item.latest_price_cents === null) return null;
  const price = formatMoney(item.latest_price_cents, item.currency ?? 'EUR');
  if (item.unit_price_cents === null || !item.unit_price_per) return price;
  const unit = formatMoney(item.unit_price_cents, item.currency ?? 'EUR');
  return t('products.price', { price, unitPrice: `${unit}/${item.unit_price_per}` });
}

/** One search result, meant to sit inside a flat Card with its siblings. */
export function ProductRow({ item, onPress, divider }: { item: Schemas['ProductOut']; onPress: () => void; divider?: boolean }) {
  const { product } = item;
  const price = priceLine(item);
  const look = categoryLook(product.category);
  const subtitle = [product.store_id, price].filter(Boolean).join(' · ');
  return (
    <ListRow
      title={product.name}
      subtitle={subtitle || undefined}
      leading={<IconBadge name={look.icon} tone={look.tone} />}
      onPress={onPress}
      a11yLabel={[product.name, price].filter(Boolean).join(', ')}
      divider={divider}
    />
  );
}
