export const lightTheme = {
  background: '#F8F9FF',
  cardBackground: '#FFFFFF',
  text: '#333333',
  textSecondary: '#666666',
  textTertiary: '#999999',
  border: '#E5E7EB',
  primary: '#4F46E5',
  primaryLight: '#E0E7FF',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#7C3AED',
  shadow: 'rgba(0, 0, 0, 0.05)',
  shadowStrong: 'rgba(0, 0, 0, 0.08)',
};

export const darkTheme = {
  background: '#0F172A',
  cardBackground: '#1E293B',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textTertiary: '#64748B',
  border: '#334155',
  primary: '#6366F1',
  primaryLight: '#312E81',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#8B5CF6',
  shadow: 'rgba(0, 0, 0, 0.3)',
  shadowStrong: 'rgba(0, 0, 0, 0.5)',
};

export type Theme = typeof lightTheme;
