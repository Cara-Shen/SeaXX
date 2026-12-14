import { Brand, byScheme, Night } from '@/constants/brand';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, ActivityIndicator, Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { applyPostImageEdit, type EditablePostImage } from '@/data/image-edit';
import { canProcessPostImage, imageEditUpdateMessage } from '@/data/image-edit-capability';
import { imageEditPreview, moveImageCrop, zoomImageCrop, originalImageEdit, type ImageCrop, type ImageEdit } from '@/utils/image-edit';

const crops: { id: ImageCrop; label: string }[] = [{ id: 'original', label: '原图' }, { id: 'free', label: '自由' }, { id: 'square', label: '1:1' }, { id: 'landscape', label: '4:3' }, { id: 'portrait', label: '3:4' }];

export function PostImageEditor({ image, onCancel, onDone, picking, appendError, onAppend, doneLabel = '完成编辑' }: { image: EditablePostImage; onCancel: () => void; onDone: (image: EditablePostImage) => void; picking?: boolean; appendError?: string | null; onAppend?: (source: 'camera' | 'album') => void; doneLabel?: string }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const original = image.originalImage ?? image;
  const processingAvailable = canProcessPostImage();
  const [edit, setEdit] = useState<ImageEdit>(() => image.imageEdit ?? originalImageEdit());
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const preview = imageEditPreview(original.width, original.height, edit, Math.max(0, viewport.width - 32), Math.max(0, viewport.height - 24));
  const current = useRef({ edit, preview, busy, phase });
  useEffect(() => { current.current = { edit, preview, busy, phase }; }, [edit, preview, busy, phase]);
  const gestureStart = useRef<{ edit: ImageEdit; x: number; y: number; distance: number; touches: number } | null>(null);
  // PanResponder registers callbacks without invoking them during render.
  // eslint-disable-next-line react-hooks/refs
  const [drag] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => processingAvailable && !current.current.busy && current.current.phase === 'ready',
    onMoveShouldSetPanResponder: () => processingAvailable && !current.current.busy && current.current.phase === 'ready',
    onPanResponderGrant: event => {
      const touches = event.nativeEvent.touches, first = touches[0];
      gestureStart.current = first ? { edit: current.current.edit, x: first.pageX, y: first.pageY, distance: touches.length > 1 ? Math.hypot(touches[1].pageX - first.pageX, touches[1].pageY - first.pageY) : 0, touches: touches.length } : null;
    },
    onPanResponderMove: event => {
      if (current.current.busy) return;
      const touches = event.nativeEvent.touches;
      if (!touches.length) return;
      const first = touches[0], distance = touches.length > 1 ? Math.hypot(touches[1].pageX - first.pageX, touches[1].pageY - first.pageY) : 0;
      let start = gestureStart.current;
      if (!start || start.touches !== touches.length) {
        start = { edit: current.current.edit, x: first.pageX, y: first.pageY, distance, touches: touches.length };
        gestureStart.current = start;
      }
      if (touches.length > 1 && start.distance > 0) setEdit(zoomImageCrop(original.width, original.height, start.edit, distance / start.distance));
      else setEdit(moveImageCrop(original.width, original.height, start.edit, first.pageX - start.x, first.pageY - start.y, current.current.preview.scale));
    },
    onPanResponderRelease: () => { gestureStart.current = null; },
    onPanResponderTerminate: () => { gestureStart.current = null; },
    onPanResponderTerminationRequest: () => false,
  }));
  const frameStart = useRef<{ edit: ImageEdit; width: number; height: number } | null>(null);
  // eslint-disable-next-line react-hooks/refs
  const [resize] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !current.current.busy,
    onPanResponderGrant: () => { frameStart.current = { edit: current.current.edit, width: current.current.preview.width, height: current.current.preview.height }; },
    onPanResponderMove: (_, gesture) => {
      const start = frameStart.current;
      if (!start || current.current.busy) return;
      const width = Math.max(64, start.width + gesture.dx), height = Math.max(64, start.height + gesture.dy);
      setEdit({ ...start.edit, crop: 'free', ratio: Math.max(0.2, Math.min(5, width / height)) });
    },
    onPanResponderTerminationRequest: () => false,
  }));
  const cancel = () => { if (!saving.current) onCancel(); };
  const done = async () => {
    if (saving.current || phase !== 'ready') return;
    saving.current = true; setBusy(true); setError(null);
    try {
      const result = await applyPostImageEdit(image, edit);
      if (mounted.current) onDone(result);
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : '图片处理失败，原图仍保留，请重试。');
    } finally { saving.current = false; if (mounted.current) setBusy(false); }
  };
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => { if (!picking) cancel(); }}>
    <SafeAreaProvider style={styles.root}>
    <SafeAreaView style={styles.root} accessibilityViewIsModal>
      <View style={styles.bar}>
        <EditorTool label="取消编辑" onPress={cancel} disabled={busy || !!picking} /><Text style={styles.title}>调整图片</Text>
        <EditorTool label={busy ? '处理中…' : doneLabel} onPress={() => { void done(); }} disabled={busy || !!picking || phase !== 'ready'} />
      </View>
      <View style={styles.viewport} onLayout={({ nativeEvent }) => setViewport({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })}>
        {preview.scale > 0 ? <View {...drag.panHandlers} pointerEvents={busy ? 'none' : 'auto'} accessibilityLabel="图片裁剪预览，单指移动，双指缩放" style={{ width: preview.width, height: preview.height, overflow: 'hidden', backgroundColor: night?.inset ?? '#ECEEF2' }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: -preview.rect.originX * preview.scale, top: -preview.rect.originY * preview.scale, width: preview.rotated.width * preview.scale, height: preview.rotated.height * preview.scale, alignItems: 'center', justifyContent: 'center' }}>
            <Image key={attempt} source={{ uri: original.uri }} resizeMode="contain" onLoad={() => setPhase('ready')} onError={() => setPhase('error')} style={{ width: original.width * preview.scale, height: original.height * preview.scale, flexShrink: 0, transform: [{ rotate: `${preview.turns * 90}deg` }] }} />
          </View>
          {edit.crop !== 'original' && phase === 'ready' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.grid]}><View style={styles.gridVertical} /><View style={styles.gridHorizontal} /></View> : null}
          {edit.crop === 'free' && phase === 'ready' && processingAvailable ? <View {...resize.panHandlers} accessibilityLabel="拖动右下角调整裁剪比例" style={styles.resizeHandle}><View style={styles.resizeMark} /></View> : null}
        </View> : null}
        {phase !== 'ready' ? <View style={styles.status}>{phase === 'loading' ? <><ActivityIndicator color={night?.link ?? Brand.blueStrong} /><Text style={styles.hint}>图片加载中…</Text></> : <><Text style={styles.hint}>图片加载失败，原图仍保留</Text><EditorTool label="重新加载图片" onPress={() => { setPhase('loading'); setAttempt(value => value + 1); }} /></>}</View> : null}
      </View>
      {!processingAvailable ? <Text accessibilityRole="alert" style={styles.error}>{imageEditUpdateMessage}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Text style={styles.hint}>{edit.crop === 'original' ? '双指放大，或选择自由裁剪' : edit.crop === 'free' ? '单指移动 · 双指缩放 · 拖动右下角调整比例' : '单指移动 · 双指缩放'}</Text>
      {appendError ? <Text style={{ color: night?.danger ?? '#A43B42', textAlign: 'center' }}>{appendError}</Text> : null}
      {onAppend ? <View style={{ flexDirection: 'row', justifyContent: 'space-evenly' }}>
        <EditorTool label="继续拍照" disabled={busy || !!picking} onPress={() => onAppend('camera')} />
        <EditorTool label="从相册选择" disabled={busy || !!picking} onPress={() => onAppend('album')} />
      </View> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ratios} contentContainerStyle={styles.ratioContent}>{crops.map(crop => <EditorTool key={crop.id} label={crop.label} disabled={busy || (!processingAvailable && crop.id !== 'original')} selected={edit.crop === crop.id} onPress={() => { setEdit(value => ({ ...value, crop: crop.id, zoom: 1, x: 0.5, y: 0.5 })); setError(null); }} />)}</ScrollView>
      <View style={styles.tools}>
        <EditorTool label="缩小" disabled={busy || !processingAvailable || edit.crop === 'original' || edit.zoom <= 1} onPress={() => setEdit(value => ({ ...value, zoom: Math.max(1, value.zoom - 0.25) }))} />
        <Text style={styles.hint}>{edit.crop === 'original' ? '1×' : `${Math.round(edit.zoom * 10) / 10}×`}</Text>
        <EditorTool label="放大" disabled={busy || !processingAvailable || edit.crop === 'original' || edit.zoom >= 3} onPress={() => setEdit(value => ({ ...value, zoom: Math.min(3, value.zoom + 0.25) }))} />
        <EditorTool label="旋转" disabled={busy || !processingAvailable} onPress={() => setEdit(value => ({ ...value, turns: (value.turns + 1) % 4, x: 0.5, y: 0.5 }))} />
        <EditorTool label="重置" disabled={busy} onPress={() => { setEdit(originalImageEdit()); setError(null); }} />
      </View>
    </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

function EditorTool({ label, onPress, disabled = false, selected = false }: { label: string; onPress: () => void; disabled?: boolean; selected?: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} style={[styles.tool, selected && styles.selected, disabled && styles.disabled]}><Text style={[styles.label, selected && styles.blue]}>{label}</Text></Pressable>;
}

const sheets = byScheme(night => StyleSheet.create({
  resizeHandle: { position: 'absolute', right: 0, bottom: 0, width: 48, height: 48, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 7 },
  resizeMark: { width: 20, height: 20, borderRightWidth: 3, borderBottomWidth: 3, borderColor: '#FFFFFF' },
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' },
  bar: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, color: night?.ink ?? '#14233B', fontWeight: '600' },
  viewport: { flex: 1, minHeight: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: night?.inset ?? '#F5F6F8', overflow: 'hidden' },
  tool: { minHeight: 44, minWidth: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', borderRadius: 10 },
  label: { fontSize: 14, color: night?.ink ?? '#14233B' },
  hint: { textAlign: 'center', fontSize: 12, color: night?.muted ?? '#697586', paddingVertical: 8 },
  blue: { color: night?.link ?? Brand.blueStrong, fontWeight: '600' }, selected: { backgroundColor: night?.tint ?? Brand.blueSoft }, disabled: { opacity: 0.35 },
  ratios: { flexGrow: 0, marginTop: 4, maxHeight: 48 }, ratioContent: { flexGrow: 1, justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', minHeight: 56, paddingHorizontal: 8 },
  status: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: night?.inset ?? '#F5F6F8' },
  error: { paddingHorizontal: 16, paddingVertical: 8, color: night?.danger ?? '#B42318', fontSize: 13 },
  grid: { borderWidth: 1, borderColor: '#FFFFFF' },
  gridVertical: { position: 'absolute', left: '33.333%', right: '33.333%', top: 0, bottom: 0, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#FFFFFF80' },
  gridHorizontal: { position: 'absolute', top: '33.333%', bottom: '33.333%', left: 0, right: 0, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#FFFFFF80' },
}));
