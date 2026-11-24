// SPDX-License-Identifier: AGPL-3.0-or-later
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { Schemas } from '@/api/client';
import { usePantry, useSearchProducts } from '@/api/hooks';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { IconBadge } from '@/components/IconBadge';
import { ListRow } from '@/components/ListRow';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { Segmented } from '@/components/Segmented';
import { Async, EmptyState } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { categoryLook } from '@/features/products/category';
import { expiryOf, type Expiry } from '@/features/products/expiry';
import { ProductRow } from '@/features/products/ProductRow';
import { useDebounced } from '@/hooks/useDebounced';
import { formatAmount, formatDay, localISODate, t, type MessageKey } from '@/i18n';
import { useTheme } from '@/theme';

type Tab = 'pantry' | 'search';
type Item = Schemas['PantryOut'];

function groupByCategory(items: Item[]): [string, Item[]][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return [...groups.entries()]
    .map(([category, list]) => [category, list.sort((a, b) => a.name.localeCompare(b.name))] as [string, Item[]])
    .sort(([a], [b]) => categoryLabel(a).localeCompare(categoryLabel(b)));
}

const categoryLabel = (category: string) => t(`category.${category}` as MessageKey);

/** Lower-case and without accents, so "platano" finds "Plátano". */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function expiryText(expiry: Expiry, date: string): string {
  if (expiry.kind === 'expired') return t('products.expiry.expired');
  if (expiry.kind === 'later') return t('products.expires', { date: formatDay(date) });
  if (expiry.days === 0) return t('products.expiry.today');
  if (expiry.days === 1) return t('products.expiry.tomorrow');
  return t('products.expiry.days', { days: expiry.days });
}

function ExpiryBadge({ expiry, date }: { expiry: Expiry; date: string }) {
  const text = expiryText(expiry, date);
  if (expiry.kind === 'later') {
    return (
      <AppText variant="caption" muted>
        {text}
      </AppText>
    );
  }
  return <Pill label={text} tone={expiry.kind === 'expired' ? 'danger' : 'warning'} />;
}

function ExpirySummary({ items, today }: { items: Item[]; today: string }) {
  const kinds = items.map((i) => expiryOf(i.expires_at, today)?.kind);
  const expired = kinds.filter((k) => k === 'expired').length;
  const soon = kinds.filter((k) => k === 'soon').length;
  if (!expired && !soon) return null;
  const expiredText = expired === 1 ? t('products.expired.one') : t('products.expired.many', { count: expired });
  const soonText = soon === 1 ? t('products.expiring.one') : t('products.expiring.many', { count: soon });
  if (expired) {
    return (
      <Banner kind="danger" icon="alert-outline" title={expiredText}>
        {soon ? soonText : undefined}
      </Banner>
    );
  }
  return (
    <Banner kind="warning" icon="alert-outline">
      {soonText}
    </Banner>
  );
}

function PantryList({ onSearch }: { onSearch: () => void }) {
  const router = useRouter();
  const { spacing } = useTheme();
  const pantry = usePantry();
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const today = localISODate();
  return (
    <Async
      query={pantry}
      isEmpty={(data) => data.items.length === 0}
      empty={
        <EmptyState
          title={t('products.pantry.empty.title')}
          message={t('products.pantry.empty.message')}
          action={<Button label={t('products.pantry.goSearch')} icon="magnify" onPress={onSearch} />}
        />
      }
    >
      {(data) => {
        const groups = groupByCategory(data.items);
        const needle = fold(filter.trim());
        const visible = groups
          .filter(([c]) => category === null || c === category)
          .map(([c, items]) => [c, items.filter((i) => fold(i.name).includes(needle))] as [string, Item[]])
          .filter(([, items]) => items.length > 0);
        return (
          <View style={{ gap: spacing.lg }}>
            <ExpirySummary items={data.items} today={today} />
            <SearchField label={t('products.filter.label')} value={filter} onChangeText={setFilter} placeholder={t('products.filter.placeholder')} />
            {groups.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                accessibilityRole="radiogroup"
                accessibilityLabel={t('products.filter.categories')}
                contentContainerStyle={{ gap: spacing.sm }}
              >
                <Chip role="radio" label={t('products.filter.all')} selected={category === null} onToggle={() => setCategory(null)} />
                {groups.map(([c]) => (
                  <Chip key={c} role="radio" label={categoryLabel(c)} selected={category === c} onToggle={() => setCategory(c)} />
                ))}
              </ScrollView>
            ) : null}
            {visible.length === 0 ? (
              <AppText muted>{t('products.filter.empty')}</AppText>
            ) : (
              visible.map(([c, items]) => {
                const look = categoryLook(c);
                return (
                  <View key={c} style={{ gap: spacing.sm }}>
                    <AppText variant="label" muted accessibilityRole="header">
                      {categoryLabel(c)}
                    </AppText>
                    <Card variant="flat" style={{ paddingVertical: spacing.xs, gap: 0 }}>
                      {items.map((item, i) => {
                        const amount = formatAmount(item.amount, item.unit);
                        const expiry = expiryOf(item.expires_at, today);
                        const expiryLabel = expiry && item.expires_at ? expiryText(expiry, item.expires_at) : null;
                        return (
                          <ListRow
                            key={item.id}
                            title={item.name}
                            subtitle={amount}
                            leading={<IconBadge name={look.icon} tone={look.tone} />}
                            trailing={expiry && item.expires_at ? <ExpiryBadge expiry={expiry} date={item.expires_at} /> : undefined}
                            onPress={() => router.push(`/products/${item.product_id}`)}
                            a11yLabel={[item.name, amount, expiryLabel].filter(Boolean).join(', ')}
                            divider={i < items.length - 1}
                          />
                        );
                      })}
                    </Card>
                  </View>
                );
              })
            )}
          </View>
        );
      }}
    </Async>
  );
}

function Search() {
  const router = useRouter();
  const { spacing } = useTheme();
  const [text, setText] = useState('');
  const query = useDebounced(text, 300);
  const results = useSearchProducts(query);
  return (
    <View style={{ gap: spacing.lg }}>
      <TextField
        label={t('products.search.label')}
        value={text}
        onChangeText={setText}
        placeholder={t('products.search.placeholder')}
        autoCapitalize="none"
      />
      {query.trim().length < 2 ? (
        <AppText variant="caption" muted>
          {t('products.search.hint')}
        </AppText>
      ) : (
        <Async
          query={results}
          isEmpty={(data) => data.items.length === 0}
          empty={<EmptyState title={t('products.search.empty.title')} message={t('products.search.empty.message')} />}
        >
          {(data) => (
            <Card variant="flat" style={{ paddingVertical: spacing.xs, gap: 0 }}>
              {data.items.map((item, i) => (
                <ProductRow
                  key={item.product.id}
                  item={item}
                  onPress={() => router.push(`/products/${item.product.id}`)}
                  divider={i < data.items.length - 1}
                />
              ))}
            </Card>
          )}
        </Async>
      )}
    </View>
  );
}

export default function ProductsScreen() {
  const [tab, setTab] = useState<Tab>('pantry');
  return (
    <Screen>
      <Segmented
        options={[
          { value: 'pantry', label: t('products.tab.pantry') },
          { value: 'search', label: t('products.tab.search') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'pantry' ? <PantryList onSearch={() => setTab('search')} /> : <Search />}
    </Screen>
  );
}
