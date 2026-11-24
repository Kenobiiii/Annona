// SPDX-License-Identifier: AGPL-3.0-or-later
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatDay, formatWeekday, t } from '@/i18n';
import { useTheme } from '@/theme';

type Props = {
  days: string[];
  selected: string;
  onSelect: (day: string) => void;
  /** Meals per day; days with meals get a dot. */
  counts: Record<string, number>;
  today: string;
};

/** The seven days of a week as a single-choice row: weekday, day number and a dot if it has meals. */
export function DayStrip({ days, selected, onSelect, counts, today }: Props) {
  const { colors, radius, spacing, fontSize } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('menu.days')} style={{ flexDirection: 'row', gap: spacing.xs }}>
      {days.map((day) => {
        const active = day === selected;
        const count = counts[day] ?? 0;
        const fg = active ? colors.onPrimary : colors.text;
        const countText = count === 0 ? t('menu.noMeals') : count === 1 ? t('menu.mealCount.one') : t('menu.mealCount.many', { count });
        return (
          <Pressable
            key={day}
            onPress={() => onSelect(day)}
            accessibilityRole="radio"
            accessibilityLabel={`${formatDay(day, 'long')}, ${countText}`}
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              minHeight: 64,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              borderRadius: radius.md,
              backgroundColor: active ? colors.primary : colors.surface,
              borderWidth: 1,
              borderColor: active ? colors.primary : day === today ? colors.primary : colors.hairline,
            }}
          >
            <AppText variant="caption" color={active ? colors.onPrimary : colors.textMuted} maxFontSizeMultiplier={1.3}>
              {formatWeekday(day)}
            </AppText>
            <AppText variant="label" color={fg} style={{ fontSize: fontSize.heading - 2 }} maxFontSizeMultiplier={1.3}>
              {Number(day.slice(8, 10))}
            </AppText>
            <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: count ? fg : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}
