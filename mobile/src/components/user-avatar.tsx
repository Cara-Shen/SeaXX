import { Night } from '@/constants/brand';
import { useColorScheme, View } from 'react-native';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useAuth } from '@/auth/auth-context';
import { avatarRepository } from '@/data/avatar-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { profileAvatarCache } from '@/utils/profile-avatar';
import { avatarPresetFromPath, fallbackAvatarPreset, type AvatarPresetId } from '@/utils/avatar-presets';
import { DefaultAvatar } from './default-avatar';

export function AvatarImage({ uri, size = 42, fallbackPreset = 'whale-v1' }: { uri?: string | null; size?: number; fallbackPreset?: AvatarPresetId }) {
  const preset = avatarPresetFromPath(uri);
  return preset ? <DefaultAvatar preset={preset} size={size} /> : uri ? <Photo key={uri} uri={uri} size={size} fallbackPreset={fallbackPreset} /> : <DefaultAvatar preset={fallbackPreset} size={size} />;
}
function Photo({ uri, size, fallbackPreset }: { uri: string; size: number; fallbackPreset: AvatarPresetId }) {
  const [failed, setFailed] = useState(false);
  return failed ? <DefaultAvatar preset={fallbackPreset} size={size} /> : <Image source={{ uri }} accessibilityLabel="用户头像" contentFit="cover" cachePolicy="none" onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size * 0.5, flexShrink: 0 }} />;
}
export function UserAvatar({ profileId, avatarPath, size = 42 }: { profileId?: string; avatarPath?: string; size?: number }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const { session, isLoading } = useAuth();
  const focused = useIsFocused();
  const viewer = session?.user.id ?? 'guest';
  const revision = useSyncExternalStore(profileAvatarCache.subscribe, profileAvatarCache.getSnapshot, profileAvatarCache.getSnapshot);
  // Profile can supply the canonical saved path. An explicit empty path means
  // default, not "keep the last signed URL until another request completes".
  const key = JSON.stringify([viewer, profileId, avatarPath, revision]);
  const [photo, setPhoto] = useState<{ key: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!focused || !profileId || isLoading || avatarPath === '' || avatarPresetFromPath(avatarPath)) return;
    // A supplied current path can be signed directly. Blocked profiles cannot be queried.
    const read = avatarPath && profileId !== viewer
      ? () => avatarRepository.urlForPath(profileId, avatarPath)
      : () => profileAvatarCache.read(viewer, profileId, () => avatarRepository.url(profileId));
    return startFocusedRequest(read, {
      onStart: () => setPhoto(null),
      onData: (uri) => setPhoto({ key, uri }),
      onError: () => setPhoto({ key, uri: null }),
      onSettled: () => {},
    });
  }, [focused, profileId, viewer, key, isLoading, avatarPath]);
  const preset = avatarPresetFromPath(avatarPath);
  if (profileId && (isLoading || (!preset && avatarPath !== '' && photo?.key !== key))) {
    return <View style={{ width: size, height: size, flexShrink: 0, borderRadius: size / 2, backgroundColor: night?.inset ?? '#E8F0F2' }} />;
  }
  return <AvatarImage uri={!isLoading && preset ? avatarPath : !isLoading && avatarPath !== '' && photo?.key === key ? photo.uri : null} fallbackPreset={fallbackAvatarPreset(profileId)} size={size} />;
}
