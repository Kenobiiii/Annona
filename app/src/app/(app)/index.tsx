// SPDX-License-Identifier: AGPL-3.0-or-later
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useProfiles, usePlan, useToday } from '@/api/hooks';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Fab } from '@/components/Fab';
import { Icon, type IconName } from '@/components/Icon';
import { IconBadge } from '@/components/IconBadge';
import { ListRow } from '@/components/ListRow';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { Async, EmptyState } from '@/components/StateViews';
import { MealDetails, needs, slotLabel, type Meal } from '@/features/meals/MealDetails';
import { MemberPicker } from '@/features/meals/MemberPicker';
import { pickNextMeal } from '@/features/today/nextMeal';
import { formatDay, localISODate, mondayOf, t } from '@/i18n';
import { useTheme } from '@/theme';

/** A picture for each meal of the day (decorative). */
const SLOT_ICON: Record<string, IconName> = {
  breakfast: 'coffee-outline',
  lunch: 'silverware-fork-knife',
  snack: 'food-apple-outline',
  dinner: 'weather-night',
};
const slotIcon = (slot: string): IconName => SLOT_ICON[slot] ?? 'silverware-fork-knife';

function NextMealCard({ meal, memberName, onOpen }: { meal: Meal; memberName?: string; onOpen: () => void }) {
  const { colors, spacing } = useTheme();
  const label = slotLabel(meal.slot) + (meal.needs.length ? ` · ${needs(meal)}` : '');
  return (
    <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
      <View style={{ height: 88, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={slotIcon(meal.slot)} size={44} color={colors.successText} />
      </View>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <Pill label={label} icon={slotIcon(meal.slot)} tone="success" />
        <AppText variant="heading">{meal.title}</AppText>
        <MealDetails meal={meal} memberName={memberName} />
        <Button label={t('today.openRecipe')} icon="chef-hat" onPress={onOpen} />
      </View>
    </Card>
  );
}

function TodayContent({ day, memberId, memberName }: { day: string; memberId?: number; memberName?: string }) {
  const router = useRouter();
  const { spacing } = useTheme();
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
                    return (
                      <View key={meal.slot}>
                        <ListRow
                          title={meal.title}
                          subtitle={slotLabel(meal.slot)}
                          leading={<IconBadge name={slotIcon(meal.slot)} />}
                          onPress={() => setOpen(expanded ? null : meal.slot)}
                          expanded={expanded}
                          a11yLabel={t('today.showMore', { meal: `${slotLabel(meal.slot)}: ${meal.title}` })}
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
      <AppText variant="caption" muted>
        {capitalise(formatDay(day, 'long'))}
      </AppText>
      <Async query={profiles} isEmpty={(data) => data.length === 0} empty={<EmptyState title={t('error.setup_required')} message={t('error.setup_required.hint')} />}>
        {(members) => {
          const member = members.find((m) => m.profile.id === memberId) ?? members[0];
          return (
            <View style={{ gap: spacing.lg }}>
              <AppText variant="title">{t('today.hello', { name: member.profile.name })}</AppText>
              <MemberPicker members={members} value={member.profile.id ?? undefined} onChange={setMemberId} />
              <TodayContent day={day} memberId={member.profile.id ?? undefined} memberName={member.profile.name} />
            </View>
          );
        }}
      </Async>
    </Screen>
  );
}
