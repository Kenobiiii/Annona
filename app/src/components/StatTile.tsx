// SPDX-License-Identifier: AGPL-3.0-or-later
import { View } from 'react-native';

import { AppText } from './AppText';
import { ProgressBar } from './ProgressBar';
import { useTheme } from '@/theme';

type Props = {
  label: string;
  value: string;
  /** A short line under the bar, e.g. the budget it is measured against. */
  caption?: string;
  /** Optional bar under the value. Above `cautionAt` (0-1) the bar turns amber; past 1 it turns red. */
  progress?: { value: number; max: number; label: string; cautionAt?: number };
};

/** A compact figure on a muted tile: "Presupuesto semana · 31 / 45 €". */
export function StatTile({ label, value, caption, progress }: Props) {
  const { colors, radius, spacing, fontSize } = useTheme();
  let fill = colors.primary;
  if (progress && progress.max > 0) {
    const ratio = progress.value / progress.max;
    if (ratio > 1) fill = colors.danger;
    else if (progress.cautionAt !== undefined && ratio >= progress.cautionAt) fill = colors.caution;
  }
  return (
    <View style={{ flex: 1, minWidth: 140, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs }}>
      <AppText variant="caption" muted>
        {label}
      </AppText>
      <AppText variant="label" style={{ fontSize: fontSize.stat }}>
        {value}
      </AppText>
      {progress ? <ProgressBar value={progress.value} max={progress.max} label={progress.label} color={fill} /> : null}
      {caption ? (
        <AppText variant="caption" muted>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}
