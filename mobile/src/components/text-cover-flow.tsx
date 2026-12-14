import { useState } from 'react';
import { useColorScheme, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Brand, byScheme, Night } from '@/constants/brand';
import { Fonts } from '@/constants/theme';
import { coverStyles, coverTextLimit, type CoverStyle } from '@/utils/cover-style';
import { PostCover } from './product-ui';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';

export type TextCoverStep = 'writing' | 'style';

// Two full-screen steps; the parent's publishing form owns title/body and drafts.
export function TextCoverFlow({ step, title, coverText = '', coverStyle, disabled = false, onTextChange, onStyleChange, onBack, onNext, nextLabel = '下一步' }: {
  step: TextCoverStep; title: string; coverText?: string; coverStyle?: CoverStyle; disabled?: boolean;
  onTextChange: (text: string) => void; onStyleChange?: (style: CoverStyle | undefined) => void;
  onBack: () => void; onNext: () => void; nextLabel?: string;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [overflow, setOverflow] = useState(false);
  const count = Array.from(coverText.trim()).length;
  const tooLong = count > coverTextLimit;
  const advance = () => { Keyboard.dismiss(); onNext(); };
  const next = <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} accessibilityState={{ disabled: disabled || tooLong }} disabled={disabled || tooLong} onPress={advance} style={({ pressed }) => [styles.next, (disabled || tooLong) && styles.disabled, pressed && styles.pressed]}><ThemedText style={styles.nextLabel}>{nextLabel}</ThemedText></Pressable>;
  return <View style={[styles.root, step === 'writing' && styles.writingRoot]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={step === 'writing' ? '返回发布' : '返回封面文字'} disabled={disabled} onPress={onBack} style={styles.back}><SocialIcon name={step === 'writing' ? 'clear' : 'back'} size={24} color={night?.ink ?? Brand.ink} /></Pressable>
      <ThemedText style={styles.heading}>{step === 'writing' ? '写封面' : onStyleChange ? '选择样式' : '封面预览'}</ThemedText>
      {step === 'writing' ? next : <View style={styles.headerSpacer} />}
    </View>
    {step === 'writing' ? <>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.writingScroll} contentContainerStyle={styles.writingContent}>
        <View style={styles.paper}>
          <ThemedText accessible={false} style={styles.quote}>“</ThemedText>
          <View style={styles.writingArea}>
            <TextInput accessibilityLabel="封面文案" placeholder="写点想法…" placeholderTextColor={night?.muted ?? "#929CA8"} value={coverText} editable={!disabled} multiline maxLength={160} onChangeText={onTextChange} style={styles.input} />
          </View>
          <ThemedText style={[styles.count, tooLong && styles.error]}>{count}/{coverTextLimit}</ThemedText>
        </View>
      </ScrollView>
      <ThemedText style={[styles.writingHint, tooLong && styles.error]} accessibilityLiveRegion="polite">{tooLong ? '封面文案最多 80 个字，输入已保留。' : Array.from(coverText.trim()).length > 20 ? '建议 20 字以内，预览不完整时可精简文案或换样式' : '建议 20 字以内，可以和正文不同'}</ThemedText>
    </> : <>
      <ScrollView style={styles.previewScroll} contentContainerStyle={styles.previewContent} showsVerticalScrollIndicator={false}>
        <PostCover title={title || '写点真心话'} coverText={coverText} coverStyle={coverStyle} style={styles.preview} onCoverOverflow={setOverflow} />
      </ScrollView>
      {onStyleChange ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.styleScroll} contentContainerStyle={styles.styleContent}>
        {[{ id: undefined, label: '自动' }, ...coverStyles].map(option => <Pressable key={option.id ?? 'auto'} accessibilityRole="button" accessibilityLabel={`封面样式：${option.label}`} accessibilityState={{ selected: coverStyle === option.id, disabled }} disabled={disabled} onPress={() => onStyleChange(option.id)} style={styles.option}>
          <PostCover title={title || '写点真心话'} coverText={coverText} coverStyle={option.id} thumbnail style={[styles.thumbnail, coverStyle === option.id && styles.active]} />
          <ThemedText style={[styles.styleLabel, coverStyle === option.id && styles.selectedLabel]}>{option.label}</ThemedText>
        </Pressable>)}
      </ScrollView> : null}
      <View style={styles.footer}><ThemedText style={styles.footerHint}>{overflow ? onStyleChange ? '文案可能显示不全，请精简或更换样式' : '文案可能显示不全，请返回精简' : onStyleChange ? '选一个喜欢的样式' : '与标题、正文分别保存'}</ThemedText>{next}</View>
    </>}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' }, writingRoot: { backgroundColor: night?.tint ?? Brand.blueSoft },
  header: { minHeight: 64, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { minWidth: 72, minHeight: 44, justifyContent: 'center', alignItems: 'flex-start' },
  heading: { flex: 1, textAlign: 'center', fontSize: 16, lineHeight: 24, fontWeight: '600', color: night?.ink ?? Brand.ink }, headerSpacer: { width: 72 },
  next: { minWidth: 72, minHeight: 44, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: Brand.blue }, nextLabel: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: Brand.onBlue }, disabled: { opacity: 0.45 }, pressed: { opacity: 0.7 },
  writingScroll: { flex: 1 }, writingContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 48 },
  paper: { minHeight: 300, maxHeight: 400, aspectRatio: 1.1, width: '100%', maxWidth: 460, alignSelf: 'center', backgroundColor: night?.surface ?? '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: night?.border ?? '#D3E9ED', boxShadow: '0px 10px 28px rgba(18,107,120,0.06)', padding: 24 },
  quote: { fontFamily: Fonts.rounded, fontSize: 52, lineHeight: 60, color: night?.muted ?? '#D2ECEF', fontWeight: '700' },
  writingArea: { flex: 1, justifyContent: 'center', paddingVertical: 8 }, input: { width: '100%', minHeight: 140, maxHeight: 196, fontFamily: Fonts.sans, fontSize: 23, lineHeight: 35, fontWeight: '600', color: night?.ink ?? Brand.ink, textAlignVertical: 'top', padding: 0, outlineWidth: 0 },
  count: { alignSelf: 'flex-end', marginTop: 14, fontSize: 12, lineHeight: 18, color: night?.muted ?? '#929CA8' },
  writingHint: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 18, color: night?.muted ?? '#7A8795', fontSize: 13, lineHeight: 20, textAlign: 'center' }, error: { color: night?.danger ?? '#B42318' },
  previewScroll: { flex: 1 }, previewContent: { flexGrow: 1, padding: 20, alignItems: 'center', justifyContent: 'center' }, preview: { width: '100%', maxWidth: 420, aspectRatio: 1, borderWidth: 0, borderRadius: 8 },
  styleScroll: { flexGrow: 0, flexShrink: 0 }, styleContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 12 }, option: { width: 60, alignItems: 'center', gap: 6, minHeight: 88 },
  thumbnail: { width: 60, aspectRatio: 1, borderRadius: 8, borderWidth: 2, borderColor: night?.border ?? '#EDF0F2' }, active: { borderColor: Brand.blue }, styleLabel: { fontSize: 12, lineHeight: 18, color: night?.muted ?? '#7A8795' }, selectedLabel: { color: night?.link ?? Brand.blueStrong, fontWeight: '600' },
  footer: { minHeight: 72, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, footerHint: { flex: 1, color: night?.muted ?? '#929CA8', fontSize: 13, lineHeight: 20 },
}));
