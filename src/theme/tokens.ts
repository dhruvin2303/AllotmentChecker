export interface ThemePalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  tabBar: string;
  tabActivePill: string;
  shadow: string;
}

export const DarkPalette: ThemePalette = {
  background: '#1E2329',
  surface: '#242A32',
  surfaceElevated: '#293039',
  surfaceSubtle: '#2C343E',
  border: '#323B46',
  borderStrong: '#475261',
  text: '#D7DEE6',
  textSecondary: '#A9B3BE',
  textMuted: '#848F9C',
  primary: '#7AA2CC',
  primarySoft: '#263445',
  primaryText: '#161B21',
  success: '#78B872',
  successSoft: '#233326',
  warning: '#D4AF6A',
  warningSoft: '#352E20',
  danger: '#D28484',
  dangerSoft: '#382628',
  info: '#7AA2CC',
  infoSoft: '#263445',
  tabBar: '#21272E',
  tabActivePill: '#343F4D',
  shadow: '#0B0D10',
};

export const LightPalette: ThemePalette = {
  background: '#ECEFF3',
  surface: '#F7F8FA',
  surfaceElevated: '#F2F4F7',
  surfaceSubtle: '#E5EAF0',
  border: '#D8DFE8',
  borderStrong: '#C3CCD8',
  text: '#2C3645',
  textSecondary: '#526072',
  textMuted: '#768496',
  primary: '#5B80B8',
  primarySoft: '#E1E9F4',
  primaryText: '#F8FAFC',
  success: '#4D8F68',
  successSoft: '#E1EFE7',
  warning: '#B5844A',
  warningSoft: '#F5EBDD',
  danger: '#B96464',
  dangerSoft: '#F3E3E3',
  info: '#4D87AD',
  infoSoft: '#E0ECF4',
  tabBar: '#F4F6F8',
  tabActivePill: '#DEE4EC',
  shadow: '#475569',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;
