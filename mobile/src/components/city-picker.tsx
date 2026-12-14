import { Brand, byScheme, Night } from '@/constants/brand';
import { useState } from 'react';
import { useColorScheme, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { findCities, type cityOptions } from '@/utils/city-options';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';

export function CityPicker({ selectedId, onSelect, onClose, presentation = 'compact', hint = '当前按作者公开地区筛选，不读取定位。' }: { selectedId?: string; onSelect: (city: typeof cityOptions[number]) => void; onClose: () => void; presentation?: 'compact' | 'page'; hint?: string }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [query, setQuery] = useState('');
  const choices = findCities(query);
  const page = presentation === 'page';
  return <View style={[styles.panel, page && styles.page]}>
    {!page ? <View style={styles.heading}><ThemedText style={styles.title}>选择城市</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="关闭城市选择" onPress={() => { Keyboard.dismiss(); onClose(); }} style={styles.close}><ThemedText style={{ fontSize: 24 }}>×</ThemedText></Pressable></View> : null}
    {page && selectedId && !query ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 16 }}><SocialIcon name="location" color={night?.link ?? Brand.blueStrong} size={18} /><ThemedText style={styles.pageName}>当前城市 · {choices.find(item => item.id === selectedId)?.label}</ThemedText></View> : null}
    <View style={styles.inputRow}><SocialIcon name="search" size={18} color={night?.muted ?? "#9299A3"} /><TextInput accessibilityLabel="查找城市" value={query} onChangeText={setQuery} placeholder="中文或英文城市名" placeholderTextColor={night?.muted ?? "#9299A3"} maxLength={60} returnKeyType="done" onSubmitEditing={Keyboard.dismiss} style={[styles.input, page && styles.pageInput]} /></View>
    {page ? <ThemedText style={styles.sectionLabel}>{query ? `匹配城市 · ${choices.length}` : `可选城市 · ${choices.length}`}</ThemedText> : null}
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={page ? styles.pageList : styles.list}>
      {choices.map((city) => <Pressable key={city.id} accessibilityRole="button" accessibilityLabel={`选择${city.label}`} accessibilityState={{ selected: selectedId === city.id }} onPress={() => { Keyboard.dismiss(); onSelect(city); }} style={({ pressed }) => [styles.row, page && styles.pageRow, page && selectedId === city.id && styles.selectedRow, pressed && styles.pressed]}><View style={{ flex: 1 }}><ThemedText style={[styles.name, page && styles.pageName]}>{city.label}</ThemedText><ThemedText style={[styles.detail, page && styles.pageDetail]}>{city.detail}</ThemedText></View>{selectedId === city.id ? <ThemedText style={{ color: night?.link ?? Brand.blueStrong }}>✓</ThemedText> : null}</Pressable>)}
      {!choices.length ? <ThemedText style={styles.noMatch}>暂无匹配城市，试试中文或英文名称。</ThemedText> : null}
    </ScrollView>
    <ThemedText style={[styles.hint, page && styles.pageHint]}>{hint}</ThemedText>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  panel: { paddingHorizontal: 18, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#EFF0F2' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '600' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: night?.inset ?? '#F5F6F8', borderRadius: 12, paddingHorizontal: 12 },
  input: { flex: 1, minHeight: 44, color: night?.ink ?? '#20252D', fontSize: 14 },
  list: { maxHeight: 176, marginTop: 5 },
  row: { minHeight: 55, flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#F0F1F3' },
  name: { fontSize: 14, lineHeight: 22, color: night?.ink ?? '#20252D' },
  detail: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#788391' },
  noMatch: { fontSize: 13, color: night?.muted ?? '#788391', paddingVertical: 18 },
  hint: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#788391', marginTop: 6 },
  page: { flex: 1, paddingTop: 16, paddingHorizontal: 18, paddingBottom: 16, borderBottomWidth: 0 },
  pageInput: { minHeight: 48, fontSize: 16 },
  sectionLabel: { marginTop: 20, marginBottom: 8, fontSize: 13, lineHeight: 20, color: night?.muted ?? '#657080' },
  pageList: { flex: 1 },
  pageRow: { minHeight: 62, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  pageName: { fontSize: 16, lineHeight: 24, color: night?.ink ?? Brand.ink },
  pageDetail: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080' },
  selectedRow: { backgroundColor: night?.tint ?? Brand.blueSoft },
  pageHint: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080', marginTop: 16 },
  pressed: { opacity: 0.55 },
}));
