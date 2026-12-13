import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bottomBarInset } from '@/utils/bottom-bar';

export function useBottomBarInset(surface: 'standard' | 'post' = 'standard') {
  const { bottom } = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(() => Platform.OS === 'ios' && Keyboard.isVisible());
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardVisible(false));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); hidden.remove(); };
  }, []);
  return bottomBarInset(bottom, Platform.OS, keyboardVisible, surface);
}
