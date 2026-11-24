// SPDX-License-Identifier: AGPL-3.0-or-later
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { Schemas } from '@/api/client';
import { useHousehold, useProfiles, usePlan, useShoppingList, useToday } from '@/api/hooks';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Fab } from '@/components/Fab';
import { Icon } from '@/components/Icon';
import { IconBadge } from '@/components/IconBadge';
import { ListRow } from '@/components/ListRow';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { StatTile } from '@/components/StatTile';
import { Async, EmptyState } from '@/components/StateViews';
import { MealDetails, needs, portionFacts, slotLabel, type Meal } from '@/features/meals/MealDetails';
import { MemberPicker } from '@/features/meals/MemberPicker';
import { slotHue, slotIcon } from '@/features/meals/slotIcon';
import { pickNextMeal } from '@/features/today/nextMeal';
import { formatDay, formatInteger, formatMoney, localISODate, mondayOf, t } from '@/i18n';
import { useTheme } from '@/theme';

type Member = Schemas['ProfileOut'];

/** "≈ 620 kcal · 45 g proteína", or null when the portion's nutrition is unknown. */
function factsLine(meal: Meal, memberName?: string): string | null {
  const facts = portionFacts(meal, memberName);
  if (!facts) return null;
  const line = `${t('today.meta.kcal', { kcal: formatInteger(facts.kcal) })} · ${t('today.meta.protein', { protein: formatInteger(facts.protein) })}`;
  return facts.estimated ? `${t('today.meta.approx')} ${line}` : line;
}

function NextMealCard({ meal, memberName, onOpen }: { meal: Meal; memberName?: string; onOpen: () => void }) {
  const { colors, hues, spacing } = useTheme();
  const hue = hues[slotHue(meal.slot)];
  const label = slotLabel(meal.slot) + (meal.needs.length ? ` · ${needs(meal)}` : '');
  const facts = portionFacts(meal, memberName);
  return (
    <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
      <View style={{ height: 104, backgroundColor: hue.band, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={slotIcon(meal.slot)} size={52} color={hue.fg} />
      </View>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          <Pill label={label} icon={slotIcon(meal.slot)} tone={slotHue(meal.slot)} />
          {meal.cooked ? <Pill label={t('today.cooked')} icon="check" tone="success" /> : null}
        </View>
        <AppText variant="heading">{meal.title}</AppText>
        {facts ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }} accessible accessibilityLabel={factsLine(meal, memberName) ?? undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Icon name="fire" size={18} color={colors.caution} />
              <AppText variant="label">
                {facts.estimated ? `${t('today.meta.approx')} ` : ''}
                {t('today.meta.kcal', { kcal: formatInteger(facts.kcal) })}
              </AppText>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Icon name="food-drumstick-outline" size={18} color={colors.textMuted} />
              <AppText variant="label">{t('today.meta.protein', { protein: formatInteger(facts.protein) })}</AppText>
            </View>
          </View>
        ) : null}
        <MealDetails meal={meal} memberName={memberName} steps={false} />
        <Button label={t('today.openRecipe')} icon="chef-hat" onPress={onOpen} />
      </View>
    </Card>
  );
}

/** Today's planned kcal against the member's target, and the week's shop against the budget. */
function DayStats({ meals, member, planId }: { meals: Meal[]; member?: Member; planId?: number }) {
  const { spacing } = useTheme();
  const household = useHousehold();
  const list = useShoppingList(planId);
  const target = member ? Number(member.targets.energy_kcal) : 0;
  const facts = meals.map((m) => portionFacts(m, member?.profile.name));
  const known = facts.every((f) => f !== null);
  const kcal = facts.reduce((sum, f) => sum + (f?.kcal ?? 0), 0);
  const approx = facts.some((f) => f?.estimated);
  const budget = household.data?.weekly_budget_cents || 0;
  const total = list.data?.total_cents;
  const currency = household.data?.currency ?? 'EUR';
  // An older server sends no `nutrition` at all: hide the tile rather than claim data is missing.
  const showKcal = meals.length > 0 && target > 0 && meals.every((m) => m.nutrition !== undefined);
  const showBudget = budget > 0 && total !== undefined;
  if (!showKcal && !showBudget) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {showKcal ? (
        known ? (
          <StatTile
            label={t('today.kcal.label')}
            value={`${approx ? '≈ ' : ''}${t('today.kcal.value', { kcal: formatInteger(kcal), target: formatInteger(target) })}`}
            caption={t('today.kcal.caption')}
            progress={{ value: kcal, max: target, label: t('today.kcal.a11y', { kcal: formatInteger(kcal), target: formatInteger(target) }) }}
          />
        ) : (
          <StatTile label={t('today.kcal.label')} value="—" caption={t('today.kcal.unknown')} />
        )
      ) : null}
      {showBudget ? (
        <StatTile
          label={t('today.budget.label')}
          value={t('today.budget.value', { total: formatMoney(total, currency), budget: formatMoney(budget, currency) })}
          progress={{
            value: total,
            max: budget,
            cautionAt: 0.85,
            label: t('today.budget.a11y', { total: formatMoney(total, currency), budget: formatMoney(budget, currency) }),
          }}
        />
      ) : null}
    </View>
  );
}

function TodayContent({ day, member }: { day: string; member?: Member }) {
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const memberId = member?.profile.id ?? undefined;
  const memberName = member?.profile.name;
  const meals = useToday(day, memberId);
  const plan = usePlan(mondayOf(day));
  const [open, setOpen] = useState<string | null>(null);
  const openRecipe = (slot: string) => router.push({ pathname: '/recipe', params: { day, slot } });

  return (
    <Async
      query={meals}
      isEmpty={(data) => data.length === 0}
      empty={
        plan.data === null ? (
          <EmptyState
            title={t('today.noPlan.title')}
            message={t('today.noPlan.message')}
            action={<Button label={t('today.createMenu')} icon="calendar-plus" onPress={() => router.push('/menu/create')} />}
          />
        ) : (
          <EmptyState title={t('today.noMeals.title')} />
        )
      }
    >
      {(data) => {
        const next = pickNextMeal<Meal>(data, new Date());
        const others = data.filter((m) => m !== next);
        return (
          <View style={{ gap: spacing.xl }}>
            <DayStats meals={data} member={member} planId={plan.data?.plan.id ?? undefined} />
            {next ? (
              <View style={{ gap: spacing.sm }}>
                <AppText variant="heading">{t('today.recipe')}</AppText>
                <NextMealCard meal={next} memberName={memberName} onOpen={() => openRecipe(next.slot)} />
              </View>
            ) : null}
            {others.length ? (
              <View style={{ gap: spacing.sm }}>
                <AppText variant="heading">{t('today.more')}</AppText>
                <Card variant="flat" style={{ paddingVertical: spacing.xs, gap: 0 }}>
                  {others.map((meal, i) => {
                    const expanded = open === meal.slot;
                    const facts = factsLine(meal, memberName);
                    return (
                      <View key={meal.slot}>
                        <ListRow
                          title={meal.title}
                          subtitle={[slotLabel(meal.slot), facts].filter(Boolean).join(' · ')}
                          leading={<IconBadge name={slotIcon(meal.slot)} tone={slotHue(meal.slot)} />}
                          trailing={meal.cooked ? <Icon name="check-circle" size={22} color={colors.primary} /> : undefined}
                          onPress={() => setOpen(expanded ? null : meal.slot)}
                          expanded={expanded}
                          a11yLabel={t('today.showMore', { meal: `${slotLabel(meal.slot)}: ${meal.title}` }) + (meal.cooked ? `, ${t('today.cooked')}` : '')}
                          divider={!expanded && i < others.length - 1}
                        />
                        {expanded ? (
                          <View style={{ gap: spacing.sm, paddingBottom: spacing.md }}>
                            <MealDetails meal={meal} memberName={memberName} />
                            <Button label={t('today.openRecipe')} icon="chef-hat" variant="secondary" onPress={() => openRecipe(meal.slot)} />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </Card>
              </View>
            ) : null}
          </View>
        );
      }}
    </Async>
  );
}

/** "martes, 24 nov" -> "Martes, 24 nov" (Spanish dates come lower-case). */
const capitalise = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

function Avatar({ name }: { name: string }) {
  const { hues, fontSize } = useTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: hues.green.band, alignItems: 'center', justifyContent: 'center' }}
    >
      <AppText variant="label" color={hues.green.fg} style={{ fontSize: fontSize.heading }}>
        {name.charAt(0).toLocaleUpperCase()}
      </AppText>
    </View>
  );
}

export default function TodayScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const day = localISODate();
  const profiles = useProfiles();
  const [memberId, setMemberId] = useState<number | undefined>();

  return (
    <Screen
      onRefresh={() => void profiles.refetch()}
      refreshing={profiles.isRefetching}
      floating={
        <>
          <Fab icon="chat-outline" label={t('today.chat')} iconOnly onPress={() => router.push('/chat')} />
          <Fab icon="receipt-text-outline" label={t('today.scan')} variant="primary" onPress={() => router.push('/receipts/new')} />
        </>
      }
    >
      <Async query={profiles} isEmpty={(data) => data.length === 0} empty={<EmptyState title={t('error.setup_required')} message={t('error.setup_required.hint')} />}>
        {(members) => {
          const member = members.find((m) => m.profile.id === memberId) ?? members[0];
          return (
            <View style={{ gap: spacing.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" muted>
                    {capitalise(formatDay(day, 'long'))}
                  </AppText>
                  <AppText variant="title">{t('today.hello', { name: member.profile.name })}</AppText>
                </View>
                <Avatar name={member.profile.name} />
              </View>
              <MemberPicker members={members} value={member.profile.id ?? undefined} onChange={setMemberId} />
              <TodayContent day={day} member={member} />
            </View>
          );
        }}
      </Async>
    </Screen>
  );
}
