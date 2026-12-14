import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { postMediaRepository } from '@/data/post-media-repository';
import { Night } from '@/constants/brand';
import { useColorScheme, ActivityIndicator, Modal, Pressable, type GestureResponderEvent, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { imageCanvas } from '@/utils/image-viewer';
import { ContentImage } from './product-ui';

export function PostImagePreview({ uri, title, style, initialRatio = 1, onOpen }: { initialRatio?: number; uri: string; title: string; style?: StyleProp<ViewStyle>; onOpen?: () => void }) {
  const dark = useColorScheme() === 'dark';
  const [open, setOpen] = useState(false);
  const [aspect, setAspect] = useState(Math.max(0.5, Math.min(2, initialRatio)));
  const [started] = useState(() => Date.now());
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="查看帖子大图" accessibilityHint="打开完整图片，可放大查看" onPress={() => { onOpen?.(); setOpen(true); }}>
      <View style={[{ width: '100%', backgroundColor: dark ? Night.inset : '#F5F6F8' }, style, StyleSheet.flatten(style)?.height == null && { aspectRatio: aspect }]}>
        <ContentImage uri={uri} label={`帖子图片：${title}`} contentFit="contain" onLoad={(width, height) => {
          if (__DEV__) console.debug('帖子图片显示耗时 ms', Date.now() - started);
          if (width > 0 && height > 0) setAspect(Math.max(0.5, Math.min(2, width / height)));
        }} />
      </View>
    </Pressable>
    {open ? <ImageViewer uri={uri} title={title} onClose={() => setOpen(false)} /> : null}
  </>;
}

function ImageViewer({ uri, title, onClose }: { uri: string; title: string; onClose: () => void }) {
  const [source, setSource] = useState(uri);
  const live = useRef(true), renewing = useRef(false);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const [zoom, setZoom] = useState(1);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [attempt, setAttempt] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const gesture = useRef({ distance: 0, x: 0, y: 0, zoom, pan, moved: false });
  const point = (event: GestureResponderEvent) => {
    const [a = event.nativeEvent, b] = event.nativeEvent.touches;
    return { distance: b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0,
      x: b ? (a.pageX + b.pageX) / 2 : a.pageX, y: b ? (a.pageY + b.pageY) / 2 : a.pageY };
  };
  function move(event: GestureResponderEvent) {
    if (!event.nativeEvent.touches.length) return;
    const p = point(event), start = gesture.current;
    if (!!p.distance !== !!start.distance) { gesture.current = { ...p, zoom, pan, moved: true }; return; }
    const dx = p.x - start.x, dy = p.y - start.y;
    if (!start.moved && !p.distance && Math.hypot(dx, dy) < 6) return;
    start.moved = true;
    const next = imageCanvas(size.width, size.height, start.distance ? start.zoom * p.distance / start.distance : start.zoom);
    const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
    setZoom(next.scale);
    setPan({ x: clamp(start.pan.x + dx, (next.width - size.width) / 2), y: clamp(start.pan.y + dy, (next.height - size.height) / 2) });
  }
  const canvas = imageCanvas(size.width, size.height, zoom);
  return <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
    <SafeAreaProvider style={styles.root}>
    <SafeAreaView style={styles.root} accessibilityViewIsModal>
      <View style={styles.bar}>
        <Text numberOfLines={1} style={styles.title}>图片</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="关闭大图" onPress={onClose} style={styles.control}><Text style={styles.label}>关闭</Text></Pressable>
      </View>
      <View style={styles.viewport} onLayout={({ nativeEvent }) => setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })}>
        {size.width > 0 && size.height > 0 ? <View style={{ width: size.width, height: size.height, justifyContent: 'center', alignItems: 'center' }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={event => { gesture.current = { ...point(event), zoom, pan, moved: event.nativeEvent.touches.length > 1 }; }}
          onResponderStart={event => { if (event.nativeEvent.touches.length > 1) gesture.current = { ...point(event), zoom, pan, moved: true }; }}
          onResponderMove={move} onResponderRelease={() => { if (!gesture.current.moved) onClose(); }}>
          <View style={{ transform: [{ translateX: pan.x }, { translateY: pan.y }] }}>
            <ViewerImage key={attempt} uri={source} title={title} width={canvas.width} height={canvas.height} retrying={attempt > 0} onRetry={() => {
              if (renewing.current) return; renewing.current = true;
              void postMediaRepository.renew(uri).then(next => { if (live.current) { setSource(next); setPan({ x: 0, y: 0 }); setZoom(1); setAttempt(value => value + 1); } }, () => {}).finally(() => { renewing.current = false; });
            }} />
          </View>
        </View> : null}
      </View>
      <View style={styles.tools}>
        <Pressable accessibilityRole="button" accessibilityLabel="缩小图片" disabled={zoom <= 1} onPress={() => { setPan({ x: 0, y: 0 }); setZoom(value => Math.max(1, value - 1)); }} style={[styles.control, zoom <= 1 && styles.disabled]}><Text style={styles.label}>−</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="图片适应屏幕" onPress={() => { setPan({ x: 0, y: 0 }); setZoom(1); }} style={styles.fit}><Text style={styles.label}>{zoom === 1 ? '适应屏幕' : `${Number(zoom.toFixed(1))}× · 复位`}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="放大图片" disabled={zoom >= 3} onPress={() => { setPan({ x: 0, y: 0 }); setZoom(value => Math.min(3, value + 1)); }} style={[styles.control, zoom >= 3 && styles.disabled]}><Text style={styles.label}>＋</Text></Pressable>
      </View>
    </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

function ViewerImage({ uri, title, width, height, retrying, onRetry }: { uri: string; title: string; width: number; height: number; retrying: boolean; onRetry: () => void }) {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  return <View style={{ width, height }}>
    <Image source={retrying ? uri : postMediaRepository.source(uri)} accessibilityLabel={`帖子图片：${title}`} contentFit="contain" cachePolicy={retrying ? 'none' : postMediaRepository.path(uri) ? 'memory' : 'disk'} style={StyleSheet.absoluteFill} onLoad={() => setPhase('ready')} onError={() => setPhase('error')} />
    {phase !== 'ready' ? <View style={styles.status}>
      {phase === 'loading' ? <><ActivityIndicator color="#FFFFFF" /><Text style={styles.hint}>图片加载中…</Text></> : <><Text style={styles.hint}>图片加载失败</Text><Pressable accessibilityRole="button" accessibilityLabel="重试加载大图" onPress={onRetry} style={styles.control}><Text style={styles.label}>重试</Text></Pressable></>}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111318' },
  viewport: { flex: 1, overflow: 'hidden' },
  bar: { minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, fontSize: 16, color: '#FFFFFF' },
  control: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  fit: { minHeight: 48, minWidth: 112, alignItems: 'center', justifyContent: 'center' },
  label: { color: '#FFFFFF', fontSize: 16, lineHeight: 24 },
  hint: { color: '#D2D6DF', fontSize: 14 },
  tools: { minHeight: 56, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20 },
  disabled: { opacity: 0.35 },
  status: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#111318' },
});
