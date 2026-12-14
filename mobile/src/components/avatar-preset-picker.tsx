import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { Brand, byScheme } from '@/constants/brand';
import { AVATAR_PRESETS, type AvatarPresetId } from '@/utils/avatar-presets';
import { DefaultAvatar } from './default-avatar';
import { ThemedText } from './themed-text';

export function AvatarPresetPicker({ value, onChange, disabled = false, compact }: { compact?: boolean; value: AvatarPresetId | null; onChange: (id: AvatarPresetId) => void; disabled?: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  if (compact && value) return <DefaultAvatar preset={value} size={42} />;
  return <View accessibilityRole="radiogroup" accessibilityLabel="选择默认头像" style={styles.grid}>
    {AVATAR_PRESETS.map(preset => <Pressable key={preset.id} accessibilityRole="radio" accessibilityLabel={`${preset.label}头像`} accessibilityState={{ selected: value === preset.id, disabled }} disabled={disabled} onPress={() => onChange(preset.id)} style={({ pressed }) => [styles.option, value === preset.id && styles.selected, { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}>
      <DefaultAvatar preset={preset.id} size={58} />
      <ThemedText style={styles.label}>{preset.label}</ThemedText>
      {value === preset.id ? <View style={styles.check}><ThemedText style={styles.checkText}>✓</ThemedText></View> : null}
    </Pressable>)}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexBasis: '30%', flexGrow: 1, minWidth: 76, minHeight: 96, padding: 8, alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1.5, borderColor: night?.border ?? Brand.blueBorder, borderRadius: 19, backgroundColor: night?.surface ?? Brand.white },
  selected: { borderColor: night?.link ?? Brand.blueStrong, backgroundColor: night?.tint ?? Brand.blueSoft },
  label: { fontSize: 13, lineHeight: 18, color: night?.link ?? Brand.blueStrong },
  check: { position: 'absolute', top: 5, right: 5, width: 18, height: 18, borderRadius: 9, backgroundColor: Brand.blueStrong, alignItems: 'center', justifyContent: 'center' },
  checkText: { color: Brand.white, fontSize: 11, lineHeight: 16, fontWeight: '800' },
}));
