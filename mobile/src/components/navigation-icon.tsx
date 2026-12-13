import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

export type NavigationIconProps = {
  name: 'home' | 'community' | 'messages' | 'profile' | 'publish';
  color: ColorValue;
};

const symbols = {
  home: { ios: 'house', android: 'home', web: 'home' },
  community: { ios: 'person.2', android: 'group', web: 'group' },
  messages: { ios: 'bubble.left', android: 'chat_bubble', web: 'chat_bubble' },
  profile: { ios: 'person', android: 'person', web: 'person' },
  publish: { ios: 'plus', android: 'add', web: 'add' },
} as const;

// Keep the same unfilled glyph, weight and frame in both selection states.
export function NavigationIcon({ name, color }: NavigationIconProps) {
  return <SymbolView name={symbols[name]} size={24} tintColor={color} weight="regular" scale="medium" resizeMode="scaleAspectFit" style={{ width: 24, height: 24 }} />;
}
