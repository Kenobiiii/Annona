// SPDX-License-Identifier: AGPL-3.0-or-later
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from '@/theme';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  hint?: string;
  /** What a screen reader says, when the visible label is only a symbol (e.g. an arrow). */
  a11yLabel?: string;
  testID?: string;
  /** Optional leading icon (decorative; the label stays the accessible name). */
  icon?: IconName;
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, hint, a11yLabel, testID, icon }: Props) {
  const { colors, radius, spacing, MIN_TOUCH } = useTheme();
  const inactive = disabled || loading;
  const background = inactive
    ? colors.disabled
    : variant === 'primary'
      ? colors.primary
      : variant === 'danger'
        ? colors.danger
        : variant === 'secondary'
          ? colors.surface
          : 'transparent';
  const foreground = inactive
    ? colors.onDisabled
    : variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.onDanger
        : colors.text;
  return (
    <Pressable
      testID={testID}
      onPress={inactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel ?? label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => ({
        minHeight: MIN_TOUCH,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: background,
        borderWidth: variant === 'secondary' ? 1 : 0,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {loading ? <ActivityIndicator color={foreground} /> : icon ? <Icon name={icon} size={20} color={foreground} /> : null}
        <AppText variant="label" color={foreground}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
