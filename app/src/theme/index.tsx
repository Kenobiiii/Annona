// SPDX-License-Identifier: AGPL-3.0-or-later
import { useColorScheme } from 'react-native';

import { elevation, fontSize, hues, MIN_TOUCH, palettes, radius, spacing } from './tokens';

export { toneColors, type Hue, type Tone } from './tokens';

export function useTheme() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { colors: palettes[scheme], hues: hues[scheme], isDark: scheme === 'dark', spacing, radius, fontSize, elevation, MIN_TOUCH };
}

export type Theme = ReturnType<typeof useTheme>;
