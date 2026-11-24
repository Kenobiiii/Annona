// SPDX-License-Identifier: AGPL-3.0-or-later
import { View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { toneColors, useTheme, type Tone } from '@/theme';

/** A small, non-interactive status label ("2 días", "Comida · 14:00"). For toggles use Chip. */
export function Pill({ label, icon, tone = 'neutral' }: { label: string; icon?: IconName; tone?: Tone }) {
  const { colors, radius, spacing } = useTheme();
  const { bg, fg } = toneColors(colors, tone);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: spacing.xs,
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 3,
        borderRadius: radius.pill,
        backgroundColor: bg,
      }}
    >
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <AppText variant="caption" color={fg}>
        {label}
      </AppText>
    </View>
  );
}
