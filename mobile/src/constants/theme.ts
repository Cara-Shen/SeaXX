/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';
import { Brand, Night } from './brand';

export const Colors = {
  light: {
    text: '#14233B',
    background: Brand.canvas,
    backgroundElement: '#FFFFFF',
    backgroundSelected: Brand.blueSoft,
    textSecondary: '#65738A',
    primary: Brand.blue,
    primaryStrong: Brand.blueStrong,
    primarySoft: Brand.blueSoft,
    border: Brand.blueBorder,
    onPrimary: Brand.onBlue,
    accent: Brand.yellow,
    accentSoft: Brand.yellowSoft,
    error: '#B42318',
    lavenderSoft: Brand.blueSoft,
    yellowSoft: Brand.yellowSoft,
  },
  dark: {
    text: Night.ink,
    background: Night.canvas,
    backgroundElement: Night.surface,
    backgroundSelected: Night.inset,
    textSecondary: Night.muted,
    primary: Brand.blue,
    primaryStrong: Night.link,
    primarySoft: Night.tint,
    onPrimary: Brand.onBlue,
    border: Night.border,
    accent: Brand.yellow,
    accentSoft: Night.warm,
    error: Night.danger,
    lavenderSoft: Night.inset,
    yellowSoft: Night.warm,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  small: 10,
  medium: 16,
  large: 24,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 24, android: 24, web: 28 }) ?? 24;
export const MaxContentWidth = 720;
