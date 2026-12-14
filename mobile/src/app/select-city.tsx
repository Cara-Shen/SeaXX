import { byScheme } from '@/constants/brand';
import { router } from 'expo-router';
import { useRef } from 'react';
import { useColorScheme, Keyboard, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CityPicker } from '@/components/city-picker';
import { useHomeRegion } from '@/components/home-region';
import { MobileTopBar } from '@/components/product-ui';

export default function SelectCityScreen() {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { city, selectCity } = useHomeRegion();
  const closed = useRef(false);
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
    <MobileTopBar title="选择城市" onBack={close} />
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <CityPicker presentation="page" selectedId={city?.id} onClose={close} onSelect={next => {
        if (closed.current) return;
        selectCity(next.id);
        close();
      }} />
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const sheets = byScheme(night => StyleSheet.create({ root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' } }));
