import { useColorScheme } from 'react-native';
import { Night } from '@/constants/brand';
import type { NavigationIconProps } from './navigation-icon';

const paths = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  community: 'M15 21v-3a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v3M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 7m1 3a4 4 0 0 1 3 4v3',
  messages: 'M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9l-6 3V5a2 2 0 0 1 2-2Z',
  profile: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  publish: 'M12 4v16M4 12h16',
};

// Real vector outlines, not font characters whose baselines vary by glyph.
export function NavigationIcon({ name, color }: NavigationIconProps) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" style={{ display: 'block', flexShrink: 0 }} fill="none" stroke={typeof color === 'string' ? color : night?.muted ?? '#65738A'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
