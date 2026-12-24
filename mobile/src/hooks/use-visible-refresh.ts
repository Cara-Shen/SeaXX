import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

// Passive reads run only while this page is visible. The initial load is owned by the caller.
export function useVisibleRefresh(refresh: () => void) {
  useFocusEffect(useCallback(() => {
    const tick = () => { if (AppState.currentState === 'active') refresh(); };
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = setInterval(tick, 30_000);
    return () => { clearInterval(timer); listener.remove(); };
  }, [refresh]));
}
