// Copied from DESIGN_TOKENS.md. Screens import from here and never hard-code hex values.
export const colors = {
  ink: '#0F172A',
  slate700: '#334155',
  slate600: '#475569',
  slate500: '#64748B',
  slate400: '#94A3B8',
  slate300: '#CBD5E1',
  slate200: '#E2E8F0',
  slate100: '#F1F5F9',
  slate50: '#F8FAFC',
  white: '#FFFFFF',
  teal: '#14B8A6',
  tealDark: '#0F766E',
  tealDeep: '#115E59',
  mint50: '#F0FDFA',
  mint100: '#CCFBF1',
  mint200: '#99F6E4',
  teal900: '#134E4A',
  sky400: '#38BDF8',
  navy: '#1E3A5F',
  amber500: '#F59E0B',
  amber50: '#FFFBEB',
  amber100: '#FEF3C7',
  amber700: '#B45309',
  amber800: '#92400E',
  amber900: '#78350F',
  red50: '#FEF2F2',
  red300: '#FCA5A5',
  red900: '#7F1D1D',
  red800: '#991B1B',
  red700: '#B91C1C',
  red600: '#DC2626',
} as const;

/** Dimmed backdrop behind bottom sheets (ink at 40%). */
export const backdrop = 'rgba(15, 23, 42, 0.4)';

/** The one shadow in the app: it lifts Home's "Needs you" cards off the white page. */
export const lift = {
  shadowColor: colors.ink,
  shadowOpacity: 0.1,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;

export const radius = { sheet: 28, card: 20, row: 16, chip: 12, control: 8, pill: 26 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 } as const;
export const type = {
  display: { fontSize: 28, lineHeight: 34, fontFamily: 'Manrope_800ExtraBold' },
  title: { fontSize: 20, lineHeight: 26, fontFamily: 'Manrope_800ExtraBold' },
  subtitle: { fontSize: 18, lineHeight: 24, fontFamily: 'Manrope_700Bold' },
  body: { fontSize: 16, lineHeight: 24, fontFamily: 'Manrope_600SemiBold' },
  small: { fontSize: 14, lineHeight: 20, fontFamily: 'Manrope_600SemiBold' },
  button: { fontSize: 16, lineHeight: 24, fontFamily: 'Manrope_800ExtraBold' },
} as const;
export const target = { min: 44, row: 56, rowWithSub: 64, button: 52 } as const;
