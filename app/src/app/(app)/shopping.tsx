// SPDX-License-Identifier: AGPL-3.0-or-later
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import type { Schemas } from '@/api/client';
import { useCatalogStores, useCheckShoppingItem, useHousehold, usePlan, useShoppingList } from '@/api/hooks';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { confirmAction } from '@/components/confirm';
import { Icon } from '@/components/Icon';
import { IconBadge } from '@/components/IconBadge';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { StatTile } from '@/components/StatTile';
import { Async, EmptyState } from '@/components/StateViews';
import { CompareSection } from '@/features/shopping/CompareSection';
import { markPantryNoticeSeen, pantryNoticeSeen } from '@/features/shopping/notice';
import { shoppingText } from '@/features/shopping/text';
import { formatAmount, formatMoney, localISODate, mondayOf, t } from '@/i18n';
import { useTheme } from '@/theme';

type Item = Schemas['ShoppingItemOut'];
type Alternative = Schemas['AlternativeOut'];

function alternativeLine(a: Alternative): string {
  const extra =
    a.extra_cost_cents === 0
      ? t('shopping.alt.same')
      : `${a.extra_cost_cents > 0 ? '+' : '−'}${formatMoney(Math.abs(a.extra_cost_cents))}`;
  const kcal =
    a.kcal_diff_pct == null ? '' : t('shopping.alt.kcal', { pct: `${Number(a.kcal_diff_pct) > 0 ? '+' : ''}${Number(a.kcal_diff_pct).toLocaleString('es-ES')}` });
  return t('shopping.alt.line', { name: a.name, extra, kcal });
}

function Row({ item, onToggle, divider }: { item: Item; onToggle: () => void; divider: boolean }) {
  const { colors, spacing, MIN_TOUCH } = useTheme();
  const [open, setOpen] = useState(false);
  const name = t('shopping.item', { packs: item.packs, name: item.name });
  const alternatives = item.alternatives ?? [];
  return (
    <View style={{ borderBottomWidth: divider ? 1 : 0, borderBottomColor: colors.hairline, paddingVertical: spacing.xs }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityLabel={name}
        accessibilityHint={t('shopping.check', { name: item.name })}
        accessibilityState={{ checked: item.checked }}
        style={({ pressed }) => ({ minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: pressed ? 0.7 : 1 })}
      >
        <Icon
          name={item.checked ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
          size={26}
          color={item.checked ? colors.primary : colors.textMuted}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="label" style={item.checked ? { textDecorationLine: 'line-through' } : undefined} muted={item.checked}>
            {name}
          </AppText>
          {item.unit_price_cents !== null ? (
            <AppText variant="caption" muted>
              {t('shopping.perPack', { price: formatMoney(item.unit_price_cents) })}
            </AppText>
          ) : null}
          {item.replaces ? <Pill label={t('shopping.replaces', { name: item.replaces })} icon="swap-horizontal" tone="info" /> : null}
        </View>
        {item.unit_price_cents !== null ? (
          <AppText variant="label" muted={item.checked}>
            {formatMoney(item.unit_price_cents * item.packs)}
          </AppText>
        ) : null}
      </Pressable>
      {alternatives.length ? (
        <View style={{ paddingLeft: 26 + spacing.md, gap: spacing.xs, paddingBottom: spacing.xs }}>
          <Button
            variant="ghost"
            icon="swap-horizontal"
            label={open ? t('shopping.alternatives.hide') : t('shopping.alternatives')}
            onPress={() => setOpen((v) => !v)}
          />
          {open
            ? alternatives.map((a) => (
                <AppText key={a.product_id} variant="caption">
                  {alternativeLine(a)}
                </AppText>
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
}

function List({ planId, defaultStore }: { planId: number; defaultStore?: string }) {
  const { spacing, colors } = useTheme();
  const stores = useCatalogStores();
  const household = useHousehold();
  const [store, setStore] = useState<string | undefined>(defaultStore);
  const list = useShoppingList(planId, store);
  const check = useCheckShoppingItem(planId);
  const [effect, setEffect] = useState<string | null>(null);

  async function toggle(item: Item) {
    if (!item.checked && !(await pantryNoticeSeen())) {
      const ok = await confirmAction(t('shopping.pantry.firstTitle'), t('shopping.pantry.firstMessage'), t('shopping.pantry.ok'), t('common.cancel'));
      if (!ok) return;
      await markPantryNoticeSeen();
    }
    check.mutate(
      { id: item.id, checked: !item.checked },
      {
        onSuccess: (updated) => {
          const e = updated.pantry_effect;
          setEffect(
            e ? t(e.direction === 'added' ? 'shopping.pantry.added' : 'shopping.pantry.removed', { item: `${e.name} (${formatAmount(e.amount, e.unit)})` }) : null,
          );
        },
      },
    );
  }

  const options = (stores.data ?? []).map((s) => ({ value: s.store_id, label: s.store_id }));
  return (
    <View style={{ gap: spacing.lg }}>
      {options.length > 1 ? (
        <Segmented label={t('shopping.store.choose')} options={options} value={store ?? list.data?.store_id ?? options[0].value} onChange={setStore} />
      ) : null}
      <Async
        query={list}
        isEmpty={(data) => data.items.length === 0 && (data.unavailable ?? []).length === 0}
        empty={<EmptyState title={t('shopping.empty.title')} message={t('shopping.empty.message')} />}
      >
        {(data) => {
          const done = data.items.filter((i) => i.checked).length;
          const budget = household.data?.weekly_budget_cents || null;
          return (
            <View style={{ gap: spacing.lg }}>
              <Card style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <IconBadge name="store-outline" tone="success" />
                  <AppText variant="heading" style={{ flex: 1 }}>
                    {t('shopping.store', { store: data.store_id })}
                  </AppText>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <StatTile
                    label={t('shopping.total')}
                    value={formatMoney(data.total_cents)}
                    caption={budget ? t('shopping.total.budget', { budget: formatMoney(budget) }) : undefined}
                    progress={
                      budget
                        ? {
                            value: data.total_cents,
                            max: budget,
                            cautionAt: 0.85,
                            label: t('shopping.total.a11y', { total: formatMoney(data.total_cents), budget: formatMoney(budget) }),
                          }
                        : undefined
                    }
                  />
                  <StatTile
                    label={t('shopping.checked')}
                    value={t('shopping.checked.value', { done, total: data.items.length })}
                    progress={{ value: done, max: data.items.length, label: t('shopping.progress', { done, total: data.items.length }) }}
                  />
                </View>
              </Card>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Icon name="information-outline" size={18} color={colors.textMuted} />
                <AppText variant="caption" muted style={{ flex: 1 }}>
                  {t('shopping.pantry.note')}
                </AppText>
              </View>
              {effect ? <Banner>{effect}</Banner> : null}
              {data.items.length ? (
                <Card variant="flat" style={{ paddingVertical: spacing.xs, gap: 0 }}>
                  {data.items.map((item, i) => (
                    <Row key={item.id} item={item} onToggle={() => void toggle(item)} divider={i < data.items.length - 1} />
                  ))}
                </Card>
              ) : null}
              {(data.unavailable ?? []).length ? (
                <Banner kind="warning" icon="alert-outline" title={t('shopping.unavailable.title')}>
                  {[
                    ...(data.unavailable ?? []).map((u) => t('shopping.unavailable.line', { name: u.name, amount: formatAmount(u.amount, u.unit) })),
                    t('shopping.unavailable.hint'),
                  ].join('\n')}
                </Banner>
              ) : null}
              {options.length > 1 ? (
                <CompareSection planId={planId} storeIds={options.map((o) => o.value)} onUse={setStore} />
              ) : null}
              <Button variant="secondary" icon="share-variant" label={t('shopping.share')} onPress={() => void Share.share({ message: shoppingText(data) })} />
            </View>
          );
        }}
      </Async>
    </View>
  );
}

export default function ShoppingScreen() {
  const week = mondayOf(localISODate());
  const plan = usePlan(week);
  const latest = useShoppingList(plan.data?.plan.id ?? undefined);
  return (
    <Screen onRefresh={() => void plan.refetch()} refreshing={plan.isRefetching}>
      <Async
        query={plan}
        isEmpty={(data) => !data}
        empty={<EmptyState title={t('shopping.empty.title')} message={t('shopping.empty.message')} />}
      >
        {(data) =>
          latest.isPending ? null : (
            <List key={data!.plan.id} planId={data!.plan.id!} defaultStore={latest.data?.store_id} />
          )
        }
      </Async>
    </Screen>
  );
}
