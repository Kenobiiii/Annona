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

/** Decorative hues for categories and meals (not status: warnings keep warning/danger). */
export type Hue = 'green' | 'teal' | 'blue' | 'purple' | 'pink' | 'coral' | 'amber';
export const HUES: Hue[] = ['green', 'teal', 'blue', 'purple', 'pink', 'coral', 'amber'];

/** Per hue: a soft `bg`, a stronger `band` (hero strips) and the `fg` for text/icons on either. */
export const hues: Record<'light' | 'dark', Record<Hue, { bg: string; band: string; fg: string }>> = {
  light: {
    green: { bg: '#EAF3DE', band: '#C0DD97', fg: '#27500A' },
    teal: { bg: '#E1F5EE', band: '#9FE1CB', fg: '#085041' },
    blue: { bg: '#E6F1FB', band: '#B5D4F4', fg: '#0C447C' },
    purple: { bg: '#EEEDFE', band: '#CECBF6', fg: '#3C3489' },
    pink: { bg: '#FBEAF0', band: '#F4C0D1', fg: '#72243E' },
    coral: { bg: '#FAECE7', band: '#F5C4B3', fg: '#712B13' },
    amber: { bg: '#FAEEDA', band: '#FAC775', fg: '#633806' },
  },
  dark: {
    green: { bg: '#1E3A0C', band: '#27500A', fg: '#C0DD97' },
    teal: { bg: '#0A3F33', band: '#085041', fg: '#9FE1CB' },
    blue: { bg: '#0E3558', band: '#0C447C', fg: '#B5D4F4' },
    purple: { bg: '#2E2870', band: '#3C3489', fg: '#CECBF6' },
    pink: { bg: '#5A1C31', band: '#72243E', fg: '#F4C0D1' },
    coral: { bg: '#5A220F', band: '#712B13', fg: '#F5C4B3' },
    amber: { bg: '#4E2C05', band: '#633806', fg: '#FAC775' },
  },
};

/** Colour roles for pills, badges and progress bars: a status, or a decorative hue. */
export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | Hue;

/** Background and foreground for a tone; every pair is AA-checked in the tests. */
export function toneColors(colors: Palette, tone: Tone): { bg: string; fg: string } {
  if ((HUES as string[]).includes(tone)) {
    const scheme = colors === palettes.dark ? 'dark' : 'light';
    const { bg, fg } = hues[scheme][tone as Hue];
    return { bg, fg };
  }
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
