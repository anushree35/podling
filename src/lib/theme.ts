/** Podling's palette: warm cream, berry, butter and sage. Soft, sporty, never clinical. */
export const C = {
  bg: '#FFF6EF',
  bgDeep: '#F6E6DA',
  surface: '#FFFFFF',
  surface2: '#FBEDE4',
  line: '#EFDCD2',
  ink: '#2A1A2E',
  inkSoft: '#4B3A4F',
  muted: '#86728A',
  faint: '#B8A6B4',
  berry: '#E8467C',
  berryDeep: '#C42E62',
  blush: '#FFD3E2',
  butter: '#FFE08A',
  butterDeep: '#F5B83D',
  sage: '#A8D5BA',
  sageDeep: '#3F8F64',
  lilac: '#D9CBFF',
  lilacDeep: '#7A5CD6',
  sky: '#CBE8FF',
  plum: '#3B2140',
  onBerry: '#FFFFFF',
  danger: '#D6455D',
};

export const F = {
  display: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_600SemiBold_Italic',
  displayBold: 'Fraunces_700Bold',
  body: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
};

export const R = { sm: 12, md: 18, lg: 26, pill: 999 };

export const MaxWidth = 520;

/** Cycle phase colors, used on the Coach tab. */
export const PHASE_COLOR: Record<string, string> = {
  menstrual: C.blush,
  follicular: C.sage,
  ovulatory: C.butter,
  luteal: C.lilac,
  unknown: C.surface2,
};
