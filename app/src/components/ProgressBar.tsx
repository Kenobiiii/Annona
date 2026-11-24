// SPDX-License-Identifier: AGPL-3.0-or-later
import { View } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  value: number;
  max: number;
  /** Spoken by screen readers, e.g. "1240 de 2300 kcal". */
  label: string;
  /** Fill colour; defaults to the primary colour. */
  color?: string;
};

/** A thin horizontal bar. The value is clamped to [0, max]; going over is the caller's message to show. */
export function ProgressBar({ value, max, label, color }: Props) {
  const { colors, radius } = useTheme();
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}
    >
      <View style={{ width: `${ratio * 100}%`, height: '100%', borderRadius: radius.pill, backgroundColor: color ?? colors.primary }} />
    </View>
  );
}
