// SPDX-License-Identifier: AGPL-3.0-or-later
import { View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { toneColors, useTheme, type Tone } from '@/theme';

/** An icon on a tinted rounded square, used as the leading visual of a row or card. */
export function IconBadge({ name, tone = 'neutral', size = 36 }: { name: IconName; tone?: Tone; size?: number }) {
  const { colors, radius } = useTheme();
  const { bg, fg } = toneColors(colors, tone);
  return (
    <View
      style={{ width: size, height: size, borderRadius: radius.sm + 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={name} size={Math.round(size * 0.55)} color={fg} />
    </View>
  );
}
