// SPDX-License-Identifier: AGPL-3.0-or-later
/** Colour tokens. Every text/background pair is checked for WCAG AA contrast in the tests. */

export type Palette = {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  border: string;
  danger: string;
  onDanger: string;
  warningBg: string;
  warningText: string;
  infoBg: string;
  infoText: string;
  disabled: string;
  onDisabled: string;
  /** Soft, decorative card outline (controls keep `border`, which meets 3:1). */
  hairline: string;
  /** Neutral tinted surface: stat tiles, icon badges, progress tracks. */
  surfaceMuted: string;
  successBg: string;
  successText: string;
  dangerBg: string;
  dangerText: string;
  /** Progress-bar fill when a value runs high (e.g. most of the budget spent). */
  caution: string;
};

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#F6F4EE',
    surface: '#FFFFFF',
    text: '#1A1A17',
    textMuted: '#55554D',
    primary: '#2E6B3E',
    onPrimary: '#FFFFFF',
    border: '#8A8A80',
    danger: '#B3261E',
    onDanger: '#FFFFFF',
    warningBg: '#FFF1CC',
    warningText: '#5A4300',
    infoBg: '#E4EEF9',
    infoText: '#16406B',
    disabled: '#E3E0D6',
    onDisabled: '#5C5B54',
    hairline: '#E3E0D6',
    surfaceMuted: '#EEEBE2',
    successBg: '#E2EFDF',
    successText: '#1F4A29',
    dangerBg: '#FBE4E1',
    dangerText: '#7A1A14',
    caution: '#9A5B00',
  },
  dark: {
    background: '#121410',
    surface: '#1C1F1A',
    text: '#ECEBE5',
    textMuted: '#B4B3A8',
    primary: '#8FD19E',
    onPrimary: '#0B2412',
    border: '#8A8F82',
    danger: '#FFB4AB',
    onDanger: '#410002',
    warningBg: '#3D3000',
    warningText: '#FFE08A',
    infoBg: '#12304F',
    infoText: '#B9D9FF',
    disabled: '#2A2D27',
    onDisabled: '#A3A298',
    hairline: '#30342D',
    surfaceMuted: '#262A23',
    successBg: '#17331F',
    successText: '#B5E3BF',
    dangerBg: '#4A1512',
    dangerText: '#FFDAD5',
    caution: '#F2C14E',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const fontSize = { caption: 13, body: 16, label: 15, heading: 20, title: 26, stat: 22 } as const;
/** Smallest comfortable touch target (Material guideline: 48 dp). */
export const MIN_TOUCH = 48;

/** Colour roles for pills, badges and progress bars. */
export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

/** Background and foreground for a tone; every pair is AA-checked in the tests. */
export function toneColors(colors: Palette, tone: Tone): { bg: string; fg: string } {
  switch (tone) {
    case 'primary':
      return { bg: colors.primary, fg: colors.onPrimary };
    case 'success':
      return { bg: colors.successBg, fg: colors.successText };
    case 'warning':
      return { bg: colors.warningBg, fg: colors.warningText };
    case 'danger':
      return { bg: colors.dangerBg, fg: colors.dangerText };
    case 'info':
      return { bg: colors.infoBg, fg: colors.infoText };
    default:
      return { bg: colors.surfaceMuted, fg: colors.text };
  }
}

/** A soft shadow for raised cards (iOS shadow* props, Android elevation). */
export const elevation = {
  card: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
} as const;
