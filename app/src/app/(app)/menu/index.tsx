// SPDX-License-Identifier: AGPL-3.0-or-later
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { usePlan, useProfiles } from '@/api/hooks';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IconBadge } from '@/components/IconBadge';
import { IconButton } from '@/components/IconButton';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Async, EmptyState } from '@/components/StateViews';
import { MealDetails, needs, slotLabel, type Meal } from '@/features/meals/MealDetails';
import { MemberPicker } from '@/features/meals/MemberPicker';
import { slotHue, slotIcon } from '@/features/meals/slotIcon';
import { DayStrip } from '@/features/menu/DayStrip';
import { SLOTS, type Slot } from '@/features/today/nextMeal';
import { addDays, formatDay, localISODate, mondayOf, t } from '@/i18n';
import { useTheme } from '@/theme';

const bySlot = (a: Meal, b: Meal) => SLOTS.indexOf(a.slot as Slot) - SLOTS.indexOf(b.slot as Slot);
const capitalise = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

export default function MenuScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ week?: string }>();
  const today = localISODate();
  const [week, setWeek] = useState(() => mondayOf(params.week ?? today));
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<number | undefined>();
  const plan = usePlan(week);
  const profiles = useProfiles();
  const members = profiles.data ?? [];
  const member = members.find((m) => m.profile.id === memberId) ?? members[0];
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const create = (regenerate: boolean) =>
    router.push({ pathname: '/menu/create', params: { week, ...(regenerate ? { regenerate: '1' } : {}) } });
  const moveWeek = (by: number) => {
    setWeek(addDays(week, by));
    setPicked(null);
    setOpen(null);
  };

  return (
    <Screen onRefresh={() => void plan.refetch()} refreshing={plan.isRefetching}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <IconButton icon="chevron-left" label={t('menu.prevWeek')} onPress={() => moveWeek(-7)} />
        <AppText variant="label" style={{ flex: 1, textAlign: 'center' }}>
          {t('menu.week', { from: formatDay(week), to: formatDay(addDays(week, 6)) })}
        </AppText>
        <IconButton icon="chevron-right" label={t('menu.nextWeek')} onPress={() => moveWeek(7)} />
      </View>

      <Async
        query={plan}
        isEmpty={(data) => data === null}
        empty={
          <EmptyState
            title={t('menu.empty.title')}
            message={t('menu.empty.message')}
            action={<Button label={t('menu.create')} icon="calendar-plus" onPress={() => create(false)} />}
          />
        }
      >
        {(data) => {
          const meals = data!.meals;
          const counts: Record<string, number> = {};
          for (const m of meals) counts[m.day] = (counts[m.day] ?? 0) + 1;
          const fallback = days.includes(today) ? today : (days.find((d) => counts[d]) ?? week);
          const day = picked && days.includes(picked) ? picked : fallback;
          const dayMeals = meals.filter((m) => m.day === day).sort(bySlot);
          return (
            <View style={{ gap: spacing.lg }}>
              <MemberPicker members={members} value={member?.profile.id ?? undefined} onChange={setMemberId} />
              <DayStrip
                days={days}
                selected={day}
                onSelect={(d) => {
                  setPicked(d);
                  setOpen(null);
                }}
                counts={counts}
                today={today}
              />
              <View style={{ gap: spacing.sm }}>
                <AppText variant="heading">{capitalise(formatDay(day, 'long'))}</AppText>
                {dayMeals.length === 0 ? (
                  <AppText muted>{t('menu.dayEmpty')}</AppText>
                ) : (
                  <Card variant="flat" style={{ paddingVertical: spacing.xs, gap: 0 }}>
                    {dayMeals.map((meal, i) => {
                      const id = `${meal.day}-${meal.slot}`;
                      const expanded = open === id;
                      return (
                        <View key={id}>
                          <ListRow
                            title={meal.title}
                            subtitle={slotLabel(meal.slot) + (meal.needs.length ? ` · ${needs(meal)}` : '')}
                            leading={<IconBadge name={slotIcon(meal.slot)} tone={slotHue(meal.slot)} />}
                            onPress={() => setOpen(expanded ? null : id)}
                            expanded={expanded}
                            a11yLabel={`${slotLabel(meal.slot)}: ${meal.title}`}
                            divider={!expanded && i < dayMeals.length - 1}
                          />
                          {expanded ? (
                            <View style={{ gap: spacing.sm, paddingBottom: spacing.md }}>
                              <MealDetails meal={meal} memberName={member?.profile.name} />
                              <Button
                                label={t('today.openRecipe')}
                                icon="chef-hat"
                                variant="secondary"
                                onPress={() => router.push({ pathname: '/recipe', params: { day: meal.day, slot: meal.slot } })}
                              />
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </Card>
                )}
              </View>
              <Button label={t('menu.regenerate')} icon="refresh" variant="secondary" onPress={() => create(true)} />
            </View>
          );
        }}
      </Async>
    </Screen>
  );
}
