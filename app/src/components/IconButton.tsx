// SPDX-License-Identifier: AGPL-3.0-or-later
import { Pressable } from 'react-native';

import { Icon, type IconName } from './Icon';
import { useTheme } from '@/theme';

/** A square button showing only an icon; `label` is what screen readers say. */
export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors, radius, MIN_TOUCH } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={24} />
    </Pressable>
  );
}
