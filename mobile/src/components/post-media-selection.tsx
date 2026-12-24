import { Image } from 'expo-image';
import { destination, moveImage, thumbnailStride } from '@/utils/media-order';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Brand, byScheme } from '@/constants/brand';
import { PostCover } from './product-ui';
import { ThemedText } from './themed-text';
import { PostImageEditor } from './post-image-editor';
import type { EditablePostImage } from '@/data/image-edit';
import { MAX_POST_IMAGES } from '@/utils/publish-draft';

export function PostMediaSelection({ images, disabled = false, onChange, onAdd, onBusyChange, addLabel = '添加图片' }: {
  images: EditablePostImage[]; disabled?: boolean; addLabel?: string; onChange: (images: EditablePostImage[]) => void;
  onAdd: () => void; onBusyChange?: (busy: boolean) => void;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [selected, setSelected] = useState(-1), [editing, setEditing] = useState(false);
  const [undo, setUndo] = useState<{ before: EditablePostImage[]; after: EditablePostImage[] } | null>(null);
  const change = (after: EditablePostImage[]) => { setUndo({ before: images, after }); onChange(after); setSelected(-1); };
  const strip = useRef<ScrollView>(null);
  const viewport = useRef({ width: 0, offset: 0 });
  const gesture = useRef<{ from: number; start: number; offset: number; delta: number; to: number; images: EditablePostImage[] } | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; delta: number } | null>(null);
  const dragging = Boolean(drag);
  useEffect(() => {
    if (!dragging) return;
    // Scroll the strip under a stationary finger so distant slots can be reached in one drag.
    const timer = setInterval(() => {
      const current = gesture.current;
      const { width, offset } = viewport.current;
      if (!current || !current.delta || !width) return;
      const center = current.from * thumbnailStride + 41 + current.delta - current.offset;
      const direction = center < 42 ? -1 : center > width - 42 ? 1 : 0;
      const max = Math.max(0, current.images.length * thumbnailStride - 10 - width);
      const x = Math.max(0, Math.min(max, offset + direction * 12));
      if (!direction || x === offset) return;
      strip.current?.scrollTo({ x, animated: false });
      viewport.current.offset = x;
      const delta = current.delta + x - current.offset;
      current.to = destination(current.from, delta, current.images.length);
      setDrag({ from: current.from, to: current.to, delta });
    }, 50);
    return () => clearInterval(timer);
  }, [dragging]);
  const reorder = (from: number, to: number) => {
    const next = moveImage(images, from, to);
    if (next !== images && !editing && !disabled) change(next);
  };
  const finishDrag = (cancel: boolean) => {
    const current = gesture.current;
    gesture.current = null; setDrag(null);
    if (current && !cancel && current.images === images) reorder(current.from, current.to);
  };
  const index = Math.min(selected, Math.max(0, images.length - 1)), image = images[index];
  const finish = () => { setEditing(false); onBusyChange?.(false); };
  return <View style={styles.root}>
    {images.length > 1 && <ThemedText type="small" themeColor="textSecondary">{drag ? `移到第 ${drag.to + 1} 张${drag.to === 0 ? '（封面）' : ''}` : '长按图片拖动排序，第一张是封面'}</ThemedText>}
    <ScrollView ref={strip} horizontal scrollEnabled={!drag} scrollEventThrottle={16}
      onLayout={event => { viewport.current.width = event.nativeEvent.layout.width; }}
      onScroll={event => { viewport.current.offset = event.nativeEvent.contentOffset.x; }}
      onTouchMove={event => {
        const current = gesture.current;
        if (!current) return;
        current.delta = event.nativeEvent.pageX - current.start;
        const delta = current.delta + viewport.current.offset - current.offset;
        current.to = destination(current.from, delta, images.length);
        setDrag({ from: current.from, to: current.to, delta });
      }}
      onTouchEnd={() => finishDrag(false)} onTouchCancel={() => finishDrag(true)}
      showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {images.map((item, position) => <Pressable key={`${position}:${item.uri}`} accessibilityRole="button" accessibilityLabel={`选择第 ${position + 1} 张图片${position === 0 ? '，封面' : ''}`} accessibilityState={{ selected: index === position }} disabled={disabled || editing} onPress={() => setSelected(position === index ? -1 : position)}
        accessibilityActions={[{ name: 'decrement', label: '向前移动' }, { name: 'increment', label: '向后移动' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'increment') reorder(position, position + 1);
          if (nativeEvent.actionName === 'decrement') reorder(position, position - 1);
        }}
        onLongPress={images.length < 2 ? undefined : event => {
          gesture.current = { from: position, start: event.nativeEvent.pageX, offset: viewport.current.offset, delta: 0, to: position, images };
          setDrag({ from: position, to: position, delta: 0 });
        }}
        style={[styles.thumbnail, (index === position || drag?.from === position) && styles.active,
          drag && drag.from === position ? { zIndex: 1, opacity: 0.85, transform: [{ translateX: drag.delta }] } :
          drag && position >= Math.min(drag.from, drag.to) && position <= Math.max(drag.from, drag.to) ?
            { transform: [{ translateX: drag.from < drag.to ? -thumbnailStride : thumbnailStride }] } : null]}>
        <PostCover title="" imageUrl={item.uri} thumbnail style={styles.cover} />
        <View style={styles.badge}><ThemedText style={styles.badgeText}>{position === 0 ? '封面' : position + 1}</ThemedText></View>
      </Pressable>)}
      {images.length < MAX_POST_IMAGES ? <Pressable accessibilityRole="button" accessibilityLabel={addLabel} disabled={disabled || editing} onPress={onAdd} style={styles.add}><ThemedText style={styles.plus}>＋</ThemedText><ThemedText style={styles.count}>{images.length}/{MAX_POST_IMAGES}</ThemedText></Pressable> : null}
    </ScrollView>
    {image && !editing ? <View style={styles.preview}>
      <Image source={{ uri: image.uri }} contentFit="contain" cachePolicy="none" style={{ width: '100%', height: 196 }} />
      <Pressable accessibilityRole="button" accessibilityLabel="关闭图片预览" style={styles.close} onPress={() => setSelected(-1)}><ThemedText style={{ color: '#FFFFFF' }}>×</ThemedText></Pressable>
      <View style={styles.actions}>
      <Action label="调整图片" disabled={disabled || editing} onPress={() => { setEditing(true); onBusyChange?.(true); }} />
      {index > 0 ? <Action label="设为封面" disabled={disabled || editing} onPress={() => change([image, ...images.filter((_, i) => i !== index)])} /> : null}
      <Action label="移除图片" disabled={disabled || editing} onPress={() => change(images.filter((_, i) => i !== index))} />
      </View>
    </View> : null}
    {undo && undo.after.length === images.length && images.every((item, i) => item.uri === undo.after[i].uri) ? <Action label="撤销上次图片操作" disabled={disabled || editing} onPress={() => { onChange(undo.before); setUndo(null); setSelected(-1); }} /> : null}
    {editing && image ? <PostImageEditor key={image.uri} image={image} onCancel={finish} onDone={next => { change(images.map((item, i) => i === index ? next : item)); finish(); }} /> : null}
  </View>;
}
function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}><ThemedText style={styles.actionLabel}>{label}</ThemedText></Pressable>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { gap: 8 }, strip: { gap: 10, paddingVertical: 3 }, thumbnail: { width: 82, height: 82, borderRadius: 13, borderWidth: 2, borderColor: 'transparent', padding: 2, overflow: 'hidden' }, active: { borderColor: Brand.blue }, cover: { width: '100%', height: '100%', borderRadius: 9, borderWidth: 0 },
  badge: { position: 'absolute', bottom: 4, left: 4, borderRadius: 6, paddingHorizontal: 5, backgroundColor: '#14233BBF' }, badgeText: { fontSize: 10, lineHeight: 18, color: '#FFFFFF' },
  add: { width: 78, height: 78, borderRadius: 13, backgroundColor: night?.inset ?? Brand.blueTint, alignItems: 'center', justifyContent: 'center', marginTop: 2 }, plus: { fontSize: 28, lineHeight: 32, color: night?.link ?? Brand.blueStrong }, count: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#71838A' },
  preview: { gap: 8, padding: 8, borderRadius: 16, backgroundColor: night?.inset ?? Brand.blueTint },
  close: { position: 'absolute', top: 8, right: 8, width: 44, height: 44, borderRadius: 22, backgroundColor: '#14233BBF', alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8 }, action: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: night?.inset ?? '#F5F8F9' }, actionLabel: { fontSize: 13, lineHeight: 21, color: night?.link ?? Brand.blueStrong },
}));
