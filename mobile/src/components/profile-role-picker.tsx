import { Brand, byScheme } from '@/constants/brand';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { Field } from './product-ui';
import { ThemedText } from './themed-text';
import { PROFILE_ROLES } from '@/utils/profile-role';

export function ProfileRolePicker({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <View style={styles.root}>
    <Field label="角色（选填）" placeholder="选择下方常用角色，也可以自己填写" value={value} onChangeText={onChange} editable={!disabled} />
    <View style={styles.choices}>{PROFILE_ROLES.map(role => <Pressable key={role} accessibilityRole="button" accessibilityLabel={`角色：${role}`} accessibilityState={{ selected: value === role, disabled }} disabled={disabled} onPress={() => onChange(value === role ? '' : role)} style={[styles.choice, value === role && styles.selected, disabled && { opacity: 0.5 }]}><ThemedText style={[styles.label, value === role && styles.selectedLabel]}>{role}</ThemedText></Pressable>)}</View>
    <ThemedText style={styles.hint}>选一个最能介绍你的角色，也可以留空。资料由本人填写。</ThemedText>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { gap: 8 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, paddingHorizontal: 12, borderRadius: 13, backgroundColor: night?.inset ?? Brand.blueTint, justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  selected: { backgroundColor: night?.tint ?? Brand.blueSoft, borderColor: night?.border ?? Brand.blueBorder }, label: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080' }, selectedLabel: { color: night?.link ?? Brand.blueStrong, fontWeight: '600' }, hint: { color: night?.muted ?? '#788391', fontSize: 11, lineHeight: 18 },
}));
