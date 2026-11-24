// SPDX-License-Identifier: AGPL-3.0-or-later
import { Pressable } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from '@/theme';

type Props = {
  label: string;
  selected: boolean;
  onToggle: () => void;
  /** `checkbox` (default) for multi-select lists, `radio` for a single-choice filter row. */
  role?: 'checkbox' | 'radio';
};

/** A toggle chip for multi-select lists, or a filter chip with radio semantics. */
export function Chip({ label, selected, onToggle, role = 'checkbox' }: Props) {
  const { colors, radius, spacing, MIN_TOUCH } = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'radio' ? { selected } : { checked: selected }}
      style={{
        minHeight: MIN_TOUCH,
        paddingHorizontal: spacing.lg,
        justifyContent: 'center',
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.surface,
      }}
    >
      <AppText variant="label" color={selected ? colors.onPrimary : colors.text}>
        {label}
      </AppText>
    </Pressable>
  );
}
