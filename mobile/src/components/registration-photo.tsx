import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { validateAvatarSelection, type AvatarSelection } from '@/utils/profile-avatar';
import { AvatarImage } from './user-avatar';
import { ThemedText } from './themed-text';

export function RegistrationPhoto({ photo, onChange, disabled, previewOnly }: {
  photo: AvatarSelection | null; onChange: (image: AvatarSelection | null) => void; disabled?: boolean; previewOnly?: boolean;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (previewOnly) return <AvatarImage uri={photo?.uri} size={42} />;
  const pick = async () => {
    if (busy || disabled) return;
    setError('');
    if (photo) { onChange(null); return; }
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8, exif: false, selectionLimit: 1 });
      if (result.canceled) return;
      const { uri, fileSize, mimeType } = result.assets[0];
      const selection = { uri, fileSize, mimeType };
      validateAvatarSelection(selection);
      onChange(selection);
    } catch (reason) { setError(reason instanceof Error ? reason.message : '请重新选择照片。'); }
    finally { setBusy(false); }
  };
  return <View>
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={() => void pick()} style={{ minHeight: 44, justifyContent: 'center' }}>
      <ThemedText type="small" themeColor="primary">{photo ? '移除预览，使用默认头像' : '选择照片（可选）'}</ThemedText>
    </Pressable>
    {photo ? <ThemedText type="small" themeColor="textSecondary">仅本次在本机预览。验证登录后，到「我的」点头像保存才上传，重启后需重选。</ThemedText> : null}
    {error ? <ThemedText type="small" themeColor="error">{error}</ThemedText> : null}
  </View>;
}
