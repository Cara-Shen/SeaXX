import { Brand, byScheme, Night } from '@/constants/brand';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { useColorScheme, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { PostImageEditor } from '@/components/post-image-editor';
import { ThemedText } from '@/components/themed-text';
import { SocialIcon, type SocialIconName } from '@/components/social-icon';
import type { EditablePostImage } from '@/data/image-edit';
import { MAX_POST_IMAGES } from '@/utils/publish-draft';
import { validatePostImageSelection } from '@/utils/post-image';

type Source = 'album' | 'camera' | 'text' | 'event' | 'drafts';
type Intent = { id: number; mode: 'post' | 'event'; image: EditablePostImage | null; images?: EditablePostImage[] };
const EntryContext = createContext<{
  open: () => void; intent: Intent | null; consume: (id: number) => void;
  openImages: (callback: (images: EditablePostImage[]) => void, limit?: number) => void;
  mediaBusy: boolean; setBlocked: (value: boolean) => void;
}>({ open: () => {}, openImages: () => {}, intent: null, consume: () => {}, mediaBusy: false, setBlocked: () => {} });
export const usePublishEntry = () => useContext(EntryContext);

// Account-keyed at the app root. No route parameter can start a camera.
export function PublishEntryProvider({ children }: PropsWithChildren) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const { session } = useAuth();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(MAX_POST_IMAGES);
  const [selectedCount, setSelectedCount] = useState(0);
  const [candidate, setCandidate] = useState<EditablePostImage | null>(null);
  const [picking, setPicking] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [mediaOnly, setMediaOnly] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const pendingSource = useRef<Source | null>(null);
  const galleryCallback = useRef<((images: EditablePostImage[]) => void) | null>(null);
  const remainingImages = useRef<EditablePostImage[]>([]), selectionLimit = useRef(MAX_POST_IMAGES);
  const serial = useRef(0), pickingLock = useRef(false), mounted = useRef(true), blockedRef = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const lock = useCallback((value: boolean) => { blockedRef.current = value; setBlocked(value); }, []);
  const consume = useCallback((id: number) => setIntent(current => current?.id === id ? null : current), []);
  const compose = (image: EditablePostImage | null, mode: 'post' | 'event' = 'post') => {
    setCandidate(null); setVisible(false);
    const images = image ? [image, ...remainingImages.current] : []; remainingImages.current = [];
    if (galleryCallback.current && image) { const callback = galleryCallback.current; galleryCallback.current = null; callback(images); return; }
    const id = ++serial.current;
    setIntent({ id, mode, image, images });
    router.push({ pathname: mode === 'event' ? '/compose-event' : '/compose-post', params: { entry: String(id) } });
  };
  const choose = async (source: Source, append = false) => {
    if (pickingLock.current || blockedRef.current || (candidate && !append)) return;
    const room = selectionLimit.current - (append ? 1 + remainingImages.current.length : 0);
    if (room <= 0) return;
    setError(null); setVisible(false); Keyboard.dismiss();
    if (!session) { router.push('/sign-in'); return; }
    if (source === 'drafts') { router.push('/drafts'); return; }
    if (source === 'text' || source === 'event') { compose(null, source === 'event' ? 'event' : 'post'); return; }
    if (source === 'camera' && Platform.OS === 'web') return;
    pickingLock.current = true; setPicking(true);
    try {
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false, selectionLimit: room, allowsMultipleSelection: source === 'album' && room > 1, orderedSelection: true };
      let result: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!mounted.current) return;
        if (!permission.granted) throw new Error('需要允许使用相机才能拍照，原有内容仍保留。');
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        // Called directly from the menu press, preserving Web user activation.
        result = await ImagePicker.launchImageLibraryAsync(options);
      }
      if (!mounted.current || result.canceled) return;
      const image = result.assets[0];
      if (!image) throw new Error('没有读取到图片，请重新选择。');
      if (result.assets.length > room) throw Error(`最多选择 ${room} 张图片。`);
      result.assets.forEach(validatePostImageSelection);
      if (append) {
        remainingImages.current.push(...result.assets);
        setSelectedCount(1 + remainingImages.current.length);
        return;
      }
      setLimit(selectionLimit.current); setSelectedCount(result.assets.length);
      remainingImages.current = result.assets.slice(1);
      setCandidate(image);
    } catch (reason) {
      if (mounted.current) { setError(reason instanceof Error ? reason.message : '无法打开图片，原有内容仍保留。'); if (!append) setVisible(true); }
    } finally {
      pickingLock.current = false;
      if (mounted.current) setPicking(false);
    }
  };
  const show = (onlyMedia: boolean) => {
    if (pickingLock.current || candidate || pendingSource.current) return;
    Keyboard.dismiss(); setError(null); setMediaOnly(onlyMedia);
    if (blockedRef.current) { setError('请先完成当前发布或核对发布结果。'); setVisible(true); return; }
    setVisible(true);
  };
  const requestChoose = (source: Source) => {
    if (pickingLock.current || blockedRef.current || candidate || pendingSource.current) return;
    if (Platform.OS === 'ios') {
      // UIKit must finish dismissing this sheet before presenting a picker/editor.
      pendingSource.current = source; setDismissing(true); setVisible(false);
    } else void choose(source); // Keep the Web picker inside the actual user gesture.
  };
  const finishDismiss = () => {
    const source = pendingSource.current; pendingSource.current = null;
    if (!mounted.current) return;
    setDismissing(false);
    if (source) void choose(source);
  };
  const open = () => { galleryCallback.current = null; selectionLimit.current = MAX_POST_IMAGES; show(false); };
  const openImages = (callback: (images: EditablePostImage[]) => void, limit = MAX_POST_IMAGES) => { galleryCallback.current = callback; selectionLimit.current = Math.max(1, Math.min(MAX_POST_IMAGES, limit)); show(true); };
  const close = () => { pendingSource.current = null; setDismissing(false); setVisible(false); galleryCallback.current = null; remainingImages.current = []; };
  const primarySources: Source[] = mediaOnly ? ['album', 'camera'] : ['album', 'camera', 'text'];
  const secondarySources: Source[] = mediaOnly ? [] : ['event', 'drafts'];
  const labels: Record<Source, string> = { album: '从相册选择', camera: '拍照', text: '写文字', event: '发活动', drafts: '草稿箱' };
  const icons: Record<Source, SocialIconName> = { album: 'image', camera: 'camera', text: 'edit', event: 'calendar', drafts: 'drafts' };
  const option = (source: Source, secondary = false) => {
    const disabled = blocked || picking || dismissing || (source === 'camera' && Platform.OS === 'web');
    return <Pressable key={source} accessibilityRole="button" accessibilityLabel={labels[source]}
      accessibilityState={{ disabled }} disabled={disabled} onPress={() => requestChoose(source)}
      style={({ pressed }) => [secondary ? styles.secondaryOption : styles.option, disabled && styles.disabled, pressed && styles.pressed]}>
      <View style={secondary ? styles.secondaryIcon : [styles.optionIcon, { backgroundColor: source === 'camera' ? night?.warm ?? Brand.yellowSoft : source === 'text' ? night ? '#203C35' : '#DDF6E9' : night?.tint ?? Brand.blueSoft }]}><SocialIcon name={icons[source]} size={secondary ? 21 : 27} color={source === 'camera' ? night?.gold ?? Brand.onYellow : source === 'text' ? night?.link ?? '#13644E' : night?.link ?? Brand.blueStrong} /></View>
      <ThemedText style={styles.optionLabel}>{labels[source]}</ThemedText>
      {source === 'camera' && Platform.OS === 'web' ? <ThemedText style={styles.hint}>请在手机 App 使用</ThemedText> : null}
    </Pressable>;
  };
  return <EntryContext.Provider value={{ open, openImages, intent, consume, mediaBusy: picking || dismissing || Boolean(candidate), setBlocked: lock }}>
    {children}
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close} onDismiss={finishDismiss}>
      <SafeAreaProvider>
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.overlay} accessibilityViewIsModal>
          <Pressable accessibilityRole="button" accessibilityLabel="关闭发布选项" onPress={close} style={StyleSheet.absoluteFill} />
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.handle} />
            <ScrollView bounces={false} style={styles.optionsScroll} contentContainerStyle={styles.optionsContent}>
            {error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
            <View style={styles.optionRow}>{primarySources.map(source => option(source))}</View>
            {secondarySources.length ? <View style={styles.optionRow}>{secondarySources.map(source => option(source, true))}</View> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="取消发布选项" onPress={close} style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}><ThemedText style={styles.cancelLabel}>取消</ThemedText></Pressable>
            </ScrollView>
          </SafeAreaView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
    {candidate ? <PostImageEditor image={candidate} doneLabel={`下一步 (${selectedCount})`} picking={picking} appendError={error} onAppend={selectedCount < limit && Platform.OS !== 'web' ? source => { void choose(source, true); } : undefined} onCancel={() => { setCandidate(null); galleryCallback.current = null; remainingImages.current = []; }} onDone={compose} /> : null}
  </EntryContext.Provider>;
}
const sheets = byScheme(night => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#14233B55' },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '100%', alignSelf: 'center', backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', paddingTop: 10 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: night?.border ?? '#D7E2F0', alignSelf: 'center', marginBottom: 24 },
  optionsScroll: { flexGrow: 0, flexShrink: 1 },
  optionsContent: { paddingHorizontal: 20, paddingBottom: 12, gap: 20 },
  optionRow: { flexDirection: 'row', gap: 12 },
  option: { flex: 1, minHeight: 112, alignItems: 'center', gap: 12, paddingVertical: 8 },
  optionIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: night?.tint ?? Brand.blueSoft, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: night?.ink ?? '#344A69', textAlign: 'center', flexShrink: 1 },
  secondaryOption: { flex: 1, minHeight: 60, borderRadius: 16, borderWidth: 1, borderColor: night?.border ?? '#E3ECF8', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, gap: 10 },
  secondaryIcon: { alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: night?.inset ?? '#F4F7FC' },
  cancelLabel: { fontSize: 15, lineHeight: 24, color: night?.muted ?? '#65738A' },
  disabled: { opacity: 0.4 }, pressed: { opacity: 0.65 },
  hint: { fontSize: 10, lineHeight: 16, color: night?.muted ?? '#65738A', textAlign: 'center' },
  error: { fontSize: 13, lineHeight: 21, color: night?.danger ?? '#B42318' },
}));
