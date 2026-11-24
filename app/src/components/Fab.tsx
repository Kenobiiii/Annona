// SPDX-License-Identifier: AGPL-3.0-or-later
import { Pressable } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from '@/theme';

type Props = {
  icon: IconName;
  /** Always the accessible name; shown next to the icon unless `iconOnly`. */
  label: string;
  onPress: () => void;
  /** `primary`: filled, for the main action. `secondary`: muted surface. */
  variant?: 'primary' | 'secondary';
  iconOnly?: boolean;
};

/** A floating action button, placed through Screen's `floating` slot. */
export function Fab({ icon, label, onPress, variant = 'secondary', iconOnly }: Props) {
  const { colors, radius, spacing, elevation, MIN_TOUCH } = useTheme();
  const fg = variant === 'primary' ? colors.onPrimary : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          minHeight: MIN_TOUCH + 4,
          minWidth: MIN_TOUCH + 4,
          paddingHorizontal: iconOnly ? 0 : spacing.lg,
          borderRadius: radius.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          backgroundColor: variant === 'primary' ? colors.primary : colors.surface,
          borderWidth: variant === 'primary' ? 0 : 1,
          borderColor: colors.hairline,
          opacity: pressed ? 0.85 : 1,
        },
        elevation.card,
        { elevation: 3, shadowOpacity: 0.12 },
      ]}
    >
      <Icon name={icon} size={22} color={fg} />
      {iconOnly ? null : (
        <AppText variant="label" color={fg}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}
