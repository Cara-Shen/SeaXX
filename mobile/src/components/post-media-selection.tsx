import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Brand } from '@/constants/brand';
import { PostCover } from './product-ui';
import { ThemedText } from './themed-text';
import { PostImageEditor } from './post-image-editor';
import { PostImagePreview } from './post-image-preview';
import type { EditablePostImage } from '@/data/image-edit';
import { MAX_POST_IMAGES } from '@/utils/publish-draft';

export function PostMediaSelection({ images, disabled = false, onChange, onAdd, onBusyChange, addLabel = '添加图片' }: {
  images: EditablePostImage[]; disabled?: boolean; addLabel?: string; onChange: (images: EditablePostImage[]) => void;
  onAdd: () => void; onBusyChange?: (busy: boolean) => void;
}) {
  const [selected, setSelected] = useState(0), [editing, setEditing] = useState(false);
  const index = Math.min(selected, Math.max(0, images.length - 1)), image = images[index];
  const finish = () => { setEditing(false); onBusyChange?.(false); };
  return <View style={styles.root}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {images.map((item, position) => <Pressable key={`${position}:${item.uri}`} accessibilityRole="button" accessibilityLabel={`选择第 ${position + 1} 张图片${position === 0 ? '，封面' : ''}`} accessibilityState={{ selected: index === position }} disabled={disabled || editing} onPress={() => setSelected(position)} style={[styles.thumbnail, index === position && styles.active]}>
        <PostCover title="" imageUrl={item.uri} thumbnail style={styles.cover} />
        <View style={styles.badge}><ThemedText style={styles.badgeText}>{position === 0 ? '封面' : position + 1}</ThemedText></View>
      </Pressable>)}
      {images.length < MAX_POST_IMAGES ? <Pressable accessibilityRole="button" accessibilityLabel={addLabel} disabled={disabled || editing} onPress={onAdd} style={styles.add}><ThemedText style={styles.plus}>＋</ThemedText><ThemedText style={styles.count}>{images.length}/{MAX_POST_IMAGES}</ThemedText></Pressable> : null}
    </ScrollView>
    {image ? <View style={styles.actions}>
      <Action label="调整图片" disabled={disabled || editing} onPress={() => { setEditing(true); onBusyChange?.(true); }} />
      <Action label="设为封面" disabled={disabled || editing || index === 0} onPress={() => { onChange([image, ...images.filter((_, i) => i !== index)]); setSelected(0); }} />
      <Action label="移除图片" disabled={disabled || editing} onPress={() => { onChange(images.filter((_, i) => i !== index)); setSelected(Math.max(0, index - 1)); }} />
    </View> : null}
    {image ? <View style={styles.preview}><PostImagePreview key={image.uri} uri={image.uri} title={index === 0 ? '封面预览' : `第 ${index + 1} 张图片`} style={styles.previewImage} /></View> : null}
    {editing && image ? <PostImageEditor key={image.uri} image={image} onCancel={finish} onDone={next => { onChange(images.map((item, i) => i === index ? next : item)); finish(); }} /> : null}
  </View>;
}
function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}><ThemedText style={styles.actionLabel}>{label}</ThemedText></Pressable>;
}
const styles = StyleSheet.create({
  root: { gap: 8 }, strip: { gap: 10, paddingVertical: 3 }, thumbnail: { width: 82, height: 82, borderRadius: 13, borderWidth: 2, borderColor: 'transparent', padding: 2, overflow: 'hidden' }, active: { borderColor: Brand.blue }, cover: { width: '100%', height: '100%', borderRadius: 9, borderWidth: 0 },
  badge: { position: 'absolute', bottom: 4, left: 4, borderRadius: 6, paddingHorizontal: 5, backgroundColor: '#14233BBF' }, badgeText: { fontSize: 10, lineHeight: 18, color: '#FFFFFF' },
  add: { width: 78, height: 78, borderRadius: 13, backgroundColor: Brand.blueTint, alignItems: 'center', justifyContent: 'center', marginTop: 2 }, plus: { fontSize: 28, lineHeight: 32, color: Brand.blueStrong }, count: { fontSize: 11, lineHeight: 18, color: '#71838A' },
  actions: { flexDirection: 'row', gap: 8 }, action: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#F5F8F9' }, actionLabel: { fontSize: 13, lineHeight: 21, color: Brand.blueStrong },
  preview: { maxWidth: 130 }, previewImage: { width: 130, height: 100, borderRadius: 10, overflow: 'hidden' },
});
