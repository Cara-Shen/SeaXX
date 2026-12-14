import { useTheme } from '@/hooks/use-theme';
import { SymbolView } from 'expo-symbols';

export type SocialIconName = 'search' | 'back' | 'share' | 'heart' | 'heartFilled' | 'star' | 'starFilled' | 'comment' | 'hide' | 'eye' | 'edit' | 'image' | 'plus' | 'settings' | 'more' | 'camera' | 'lock' | 'person' | 'pin' | 'trash' | 'calendar' | 'drafts' | 'location' | 'clear' | 'chevronDown';
export type SocialIconProps = { name: SocialIconName; size?: number; color?: string };

const symbols = {
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  clear: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  drafts: { ios: 'doc.text', android: 'description', web: 'description' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  pin: { ios: 'pin.fill', android: 'push_pin', web: 'push_pin' },
  trash: { ios: 'trash', android: 'delete_outline', web: 'delete_outline' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  camera: { ios: 'camera', android: 'photo_camera', web: 'photo_camera' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  back: { ios: 'chevron.left', android: 'arrow_back_ios_new', web: 'arrow_back_ios_new' },
  share: { ios: 'arrowshape.turn.up.right', android: 'forward', web: 'forward' },
  heart: { ios: 'heart', android: 'favorite', web: 'favorite' },
  heartFilled: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  star: { ios: 'star', android: 'star', web: 'star' },
  starFilled: { ios: 'star.fill', android: 'star', web: 'star' },
  comment: { ios: 'bubble.right', android: 'chat_bubble', web: 'chat_bubble' },
  hide: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  image: { ios: 'photo', android: 'image', web: 'image' },
  plus: { ios: 'plus.circle', android: 'add_circle_outline', web: 'add_circle_outline' },
} as const;

export function SocialIcon({ name, size = 24, color }: SocialIconProps) {
  const theme = useTheme();
  return <SymbolView name={symbols[name]} size={size} tintColor={color ?? theme.text} />;
}
