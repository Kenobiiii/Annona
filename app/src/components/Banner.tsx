// SPDX-License-Identifier: AGPL-3.0-or-later
import { View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from '@/theme';

type Props = { kind?: 'info' | 'warning' | 'danger'; title?: string; icon?: IconName; children?: string };

export function Banner({ kind = 'info', title, icon, children }: Props) {
  const { colors, radius, spacing } = useTheme();
  const background = kind === 'warning' ? colors.warningBg : kind === 'danger' ? colors.dangerBg : colors.infoBg;
  const color = kind === 'warning' ? colors.warningText : kind === 'danger' ? colors.dangerText : colors.infoText;
  return (
    <View
      accessibilityRole="alert"
      style={{ backgroundColor: background, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', gap: spacing.sm }}
    >
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <View style={{ flex: 1, gap: spacing.xs }}>
        {title ? (
          <AppText variant="label" color={color}>
            {title}
          </AppText>
        ) : null}
        {children ? (
          <AppText variant="caption" color={color}>
            {children}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
