// SPDX-License-Identifier: AGPL-3.0-or-later
import { TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from './Icon';
import { useTheme } from '@/theme';

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel'> & {
  /** Screen readers say this; there is no visible label (the magnifier and placeholder show the purpose). */
  label: string;
};

/** A compact search box with a magnifier, for filtering lists. Forms keep using TextField. */
export function SearchField({ label, ...input }: Props) {
  const { colors, radius, spacing, MIN_TOUCH, fontSize } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        minHeight: MIN_TOUCH,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Icon name="magnify" size={20} color={colors.textMuted} />
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        {...input}
        style={{ flex: 1, minHeight: MIN_TOUCH, color: colors.text, fontSize: fontSize.body }}
      />
    </View>
  );
}
