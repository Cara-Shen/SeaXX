import { useState } from 'react';
import { useColorScheme, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, byScheme } from '@/constants/brand';
import { defaultPostSearch, searchMedia, searchPeriods, type PostSearchOptions } from '@/utils/search-options';
import { PrimaryButton } from './product-ui';
import { ThemedText } from './themed-text';

export function SearchFiltersPanel({ value, onApply, onClose }: { value: PostSearchOptions; onApply: (options: PostSearchOptions) => void; onClose: () => void }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [draft, setDraft] = useState(value);
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.backdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="取消搜索筛选" onPress={onClose} style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={['bottom']} style={styles.panel} accessibilityViewIsModal>
        <View style={styles.heading}><ThemedText style={styles.title}>筛选帖子</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="关闭搜索筛选" onPress={onClose} style={styles.close}><ThemedText style={styles.cross}>×</ThemedText></Pressable></View>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText style={styles.groupTitle}>排序方式</ThemedText>
          <View accessibilityRole="radiogroup" accessibilityLabel="排序方式" style={styles.choices}>{(['relevance', 'latest'] as const).map(sort => <Pressable key={sort} accessibilityRole="radio" accessibilityState={{ checked: draft.sort === sort }} onPress={() => setDraft({ ...draft, sort })} style={[styles.choice, draft.sort === sort && styles.selected]}><ThemedText style={[styles.label, draft.sort === sort && styles.selectedLabel]}>{sort === 'latest' ? '最新' : '综合'}</ThemedText></Pressable>)}</View>
          <ThemedText style={styles.groupTitle}>发布时间</ThemedText>
          <View accessibilityRole="radiogroup" accessibilityLabel="发布时间" style={styles.choices}>{searchPeriods.map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityLabel={item.label} aria-checked={draft.days === item.value} accessibilityState={{ checked: draft.days === item.value }} onPress={() => setDraft({ ...draft, days: item.value })} style={[styles.choice, draft.days === item.value && styles.selected]}><ThemedText style={[styles.label, draft.days === item.value && styles.selectedLabel]}>{item.label}</ThemedText></Pressable>)}</View>
          <ThemedText style={styles.groupTitle}>内容形式</ThemedText>
          <View accessibilityRole="radiogroup" accessibilityLabel="内容形式" style={styles.choices}>{searchMedia.map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityLabel={item.label} aria-checked={draft.media === item.value} accessibilityState={{ checked: draft.media === item.value }} onPress={() => setDraft({ ...draft, media: item.value })} style={[styles.choice, draft.media === item.value && styles.selected]}><ThemedText style={[styles.label, draft.media === item.value && styles.selectedLabel]}>{item.label}</ThemedText></Pressable>)}</View>
        </ScrollView>
        <View style={styles.actions}><Pressable accessibilityRole="button" accessibilityLabel="重置搜索筛选" onPress={() => setDraft({ ...defaultPostSearch, sort: draft.sort })} style={styles.reset}><ThemedText>重置</ThemedText></Pressable><View style={styles.apply}><PrimaryButton label="查看结果" onPress={() => onApply(draft)} /></View></View>
      </SafeAreaView>
    </View>
  </Modal>;
}
const sheets = byScheme(night => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0C232966' },
  panel: { maxHeight: '85%', backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, lineHeight: 28, fontWeight: '600', color: night?.ink ?? Brand.ink },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, cross: { fontSize: 26, color: night?.muted ?? '#657080' },
  content: { gap: 12, paddingBottom: 22 }, groupTitle: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: night?.ink ?? Brand.ink, marginTop: 12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { width: '30%', minHeight: 44, paddingHorizontal: 5, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: night?.inset ?? '#F4F7F7', borderWidth: 1, borderColor: night?.border ?? '#F4F7F7' },
  selected: { backgroundColor: night?.tint ?? Brand.blueSoft, borderColor: Brand.blue }, label: { fontSize: 13, lineHeight: 20, color: night?.muted ?? '#657080' }, selectedLabel: { color: night?.link ?? Brand.blueStrong, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 16, paddingTop: 8 },
  reset: { minHeight: 54, width: 80, alignItems: 'center', justifyContent: 'center' }, apply: { flex: 1 },
}));
