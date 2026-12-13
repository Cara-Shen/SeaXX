import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Brand } from '@/constants/brand';

export function FishAvatar({ size = 42 }: { size?: number }) {
  return <View accessibilityLabel="SeaXX 小鱼头像" style={[styles.fishAvatar, { width: size, height: size, borderRadius: size * 0.27 }]}>
    <Image source={require('../../assets/brand/seaxx-avatar.png')} contentFit="contain" style={StyleSheet.absoluteFill} accessible={false} />
  </View>;
}
const styles = StyleSheet.create({
  fishAvatar: { overflow: 'hidden', flexShrink: 0, backgroundColor: Brand.blue },
});
