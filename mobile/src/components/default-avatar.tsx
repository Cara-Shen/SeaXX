import { Image } from 'expo-image';
import { AVATAR_PRESETS, type AvatarPresetId } from '@/utils/avatar-presets';

const sources = {
  'whale-v1': require('../../assets/avatars/whale-v1.png'),
  'ray-v1': require('../../assets/avatars/ray-v1.png'),
  'jelly-v1': require('../../assets/avatars/jelly-v1.png'),
  'shell-v1': require('../../assets/avatars/shell-v1.png'),
  'turtle-v1': require('../../assets/avatars/turtle-v1.png'),
  'nautilus-v1': require('../../assets/avatars/nautilus-v1.png'),
};
export function DefaultAvatar({ preset = 'whale-v1', size = 42 }: { preset?: AvatarPresetId; size?: number }) {
  return <Image source={sources[preset]} contentFit="cover" accessibilityLabel={`默认头像：${AVATAR_PRESETS.find(p => p.id === preset)?.label ?? '海洋伙伴'}`} style={{ width: size, height: size, borderRadius: size * 0.34, flexShrink: 0 }} />;
}
