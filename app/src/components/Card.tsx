// SPDX-License-Identifier: AGPL-3.0-or-later
import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

type Props = ViewProps & {
  /** `raised` (default): white with a soft shadow. `flat`: hairline only, for cards inside cards or dense lists. */
  variant?: 'raised' | 'flat';
};

export function Card({ style, variant = 'raised', ...props }: Props) {
  const { colors, radius, spacing, elevation } = useTheme();
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.hairline,
          padding: spacing.lg,
          gap: spacing.sm,
        },
        variant === 'raised' ? elevation.card : null,
        style,
      ]}
    />
  );
}
