import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ReferenceChoices } from './comment-extra-panel';
import { CityPicker } from './city-picker';
import { ThemedText } from './themed-text';
import { SocialIcon } from './social-icon';
import type { BodyReference } from '@/utils/body-references';

type Panel = 'mention' | 'quote' | 'city' | 'intent';
export function PublishTools({ disabled, onInsert, onRefocus, onMention }: { disabled: boolean; onInsert: (text: string, target?: { kind: BodyReference['kind']; id: string; name: string }) => void; onRefocus: () => void; onMention?: () => void }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const close = () => { setPanel(null); if (Platform.OS !== 'ios') onRefocus(); };
  const open = (value: Panel) => { Keyboard.dismiss(); setPanel(value); };
  const insert = (text: string, target?: { kind: BodyReference['kind']; id: string; name: string }) => { onInsert(text, target); close(); };
  return <View style={styles.root}>
    <View style={styles.row}>{[
      { label: '# 话题', action: () => { onInsert('#'); onRefocus(); } },
      { label: '@ 用户', action: () => { if (onMention) onMention(); else open('mention'); } },
      { label: '引用帖子', action: () => open('quote') },
      { label: '机会标记', action: () => open('intent') },
    ].map(tool => <Pressable key={tool.label} accessibilityRole="button" accessibilityLabel={tool.label} disabled={disabled} onPress={tool.action} style={styles.tool}><ThemedText style={styles.label}>{tool.label}</ThemedText></Pressable>)}</View>
    <Pressable accessibilityRole="button" accessibilityLabel="标记地点" disabled={disabled} onPress={() => open('city')} style={styles.location}><View style={styles.locationLabel}><SocialIcon name="location" size={18} color="#6582A8" /><ThemedText style={styles.locationText}>标记地点</ThemedText></View><ThemedText style={styles.chevron}>›</ThemedText></Pressable>
    <Modal visible={panel !== null} transparent animationType="slide" onRequestClose={close} onDismiss={onRefocus}>
      <SafeAreaProvider><KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><SafeAreaView edges={['top', 'bottom']} style={styles.sheet}>
        {panel === 'city' ? <CityPicker onClose={close} onSelect={city => insert(`\n📍 ${city.label} · ${city.region}\n`)} hint="仅把所选城市写入公开正文，不读取定位或改变同城筛选。" /> : panel ? <>
          <View style={styles.heading}><ThemedText style={styles.headingText}>{panel === 'mention' ? '选择用户' : panel === 'quote' ? '引用帖子' : '机会标记'}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="关闭发帖工具" onPress={close} style={styles.close}><ThemedText style={styles.chevron}>×</ThemedText></Pressable></View>
          {panel === 'intent' ? <><View style={styles.row}>{['招聘', '寻求合作'].map(label => <Pressable key={label} accessibilityRole="button" accessibilityLabel={`插入#${label}`} onPress={() => insert(` #${label} `)} style={styles.tool}><ThemedText style={styles.label}>#{label}</ThemedText></Pressable>)}</View><ThemedText style={styles.hint}>可选标签，插入正文后可直接修改或删除。</ThemedText></> : <ReferenceChoices key={panel} mode={panel} identityBound onSelect={result => insert('', { kind: panel === 'mention' ? 'person' : 'post', id: result.id, name: result.title })} />}
        </> : null}
      </SafeAreaView></KeyboardAvoidingView></SafeAreaProvider>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  root: { gap: 12, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E6EDF7' }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tool: { flexGrow: 1, flexBasis: 60, minHeight: 44, minWidth: 60, borderRadius: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F7FD' },
  label: { fontSize: 12, lineHeight: 20, color: '#526A89', fontWeight: '500' },
  location: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E8EEF7' },
  locationLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  locationText: { color: '#526A89', fontSize: 14 }, chevron: { color: '#859AB5', fontSize: 24, lineHeight: 30 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,59,0.22)' },
  sheet: { maxHeight: '85%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headingText: { fontSize: 15, fontWeight: '600' },
  close: { height: 44, width: 44, justifyContent: 'center', alignItems: 'center' }, hint: { fontSize: 12, lineHeight: 20, color: '#788391' },
});
