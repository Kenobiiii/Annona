// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { useTheme } from '@/theme';

type Props = {
  title: string;
  subtitle?: string;
  /** Usually an IconBadge. */
  leading?: ReactNode;
  /** A Pill, a short text or an icon. Pressable rows without one show a chevron. */
  trailing?: ReactNode;
  onPress?: () => void;
  a11yLabel?: string;
  a11yHint?: string;
  /** Draw a hairline under the row (all rows of a group but the last). */
  divider?: boolean;
  /** For rows that open details below them: announced to screen readers, and the chevron points down/up. */
  expanded?: boolean;
};

/** One line of a dense list: leading visual, title over subtitle, trailing info. */
export function ListRow({ title, subtitle, leading, trailing, onPress, a11yLabel, a11yHint, divider, expanded }: Props) {
  const { colors, spacing, MIN_TOUCH } = useTheme();
  const content = (
    <>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" muted>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing ??
        (onPress ? (
          <Icon name={expanded === undefined ? 'chevron-right' : expanded ? 'chevron-up' : 'chevron-down'} color={colors.textMuted} />
        ) : null)}
    </>
  );
  const style = {
    minHeight: MIN_TOUCH + 8,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: divider ? 1 : 0,
    borderBottomColor: colors.hairline,
  };
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      accessibilityHint={a11yHint}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={({ pressed }) => [style, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}
