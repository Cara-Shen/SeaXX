import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { Brand, byScheme, Night } from '@/constants/brand';
import { visibilityLabels, type PostVisibility } from '@/utils/owned-posts';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';

export function PostVisibilityChoice({ value, disabled, onChange }: { value: PostVisibility; disabled?: boolean; onChange: (value: PostVisibility) => void }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  return <View accessibilityRole="radiogroup" accessibilityLabel="帖子可见范围" style={styles.root}>
    <ThemedText style={styles.heading}>谁可以看</ThemedText>
    {(['public', 'only_me'] as const).map(option => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={visibilityLabels[option]} accessibilityState={{ checked: value === option, disabled }} disabled={disabled} onPress={() => onChange(option)} style={({ pressed }) => [styles.option, value === option && styles.selected, pressed && { opacity: 0.65 }]}>
      <SocialIcon name={option === 'public' ? 'eye' : 'lock'} size={20} color={value === option ? night?.link ?? Brand.blueStrong : night?.muted ?? '#71838A'} />
      <View style={styles.copy}><ThemedText style={styles.label}>{visibilityLabels[option]}</ThemedText><ThemedText style={styles.hint}>{option === 'public' ? '可以被浏览、搜索和分享' : '只有你能查看，不发送 @ 提醒'}</ThemedText></View>
      <View style={[styles.radio, value === option && styles.radioSelected]}>{value === option ? <View style={styles.dot} /> : null}</View>
    </Pressable>)}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { gap: 8 }, heading: { fontSize: 13, lineHeight: 22, color: night?.muted ?? '#71838A', marginBottom: 2 }, option: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: night?.border ?? '#E6EDEF', backgroundColor: night?.surface ?? '#FFFFFF' }, selected: { backgroundColor: night?.inset ?? Brand.blueTint, borderColor: night?.border ?? Brand.blueBorder }, copy: { flex: 1 }, label: { fontSize: 15, lineHeight: 24, color: night?.ink ?? Brand.ink, fontWeight: '600' }, hint: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#71838A' }, radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: night?.border ?? '#BDCDD1', alignItems: 'center', justifyContent: 'center' }, radioSelected: { borderColor: night?.link ?? Brand.blueStrong }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.blueStrong },
}));
