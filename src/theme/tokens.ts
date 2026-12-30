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
  background: '#1A1F24',
  surface: '#101418',
  surfaceElevated: '#171C22',
  surfaceSubtle: '#1E242B',
  border: '#1F262E',
  borderStrong: '#4A5568',
  text: '#F2F5F8',
  textSecondary: '#C5CDD6',
  textMuted: '#98A2AD',
  primary: '#7AB8F5',
  primarySoft: '#1B2F44',
  primaryText: '#0E1216',
  success: '#6CE000',
  successSoft: '#183015',
  warning: '#FBBF24',
  warningSoft: '#33270D',
  danger: '#F87171',
  dangerSoft: '#3A1A1D',
  info: '#7AB8F5',
  infoSoft: '#1B2F44',
  tabBar: '#151A20',
  tabActivePill: '#374454',
  shadow: '#000000',
};

export const LightPalette: ThemePalette = {
  background: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceElevated: '#F8FAFC',
  surfaceSubtle: '#E9EEF5',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  primary: '#2563EB',
  primarySoft: '#DBEAFE',
  primaryText: '#FFFFFF',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#0284C7',
  infoSoft: '#E0F2FE',
  tabBar: '#FFFFFF',
  tabActivePill: '#E2E8F0',
  shadow: '#0F172A',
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
