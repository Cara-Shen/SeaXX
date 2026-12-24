import { Brand, byScheme, Night } from '@/constants/brand';
import { Link } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { postMediaRepository } from '@/data/post-media-repository';
import { useColorScheme,
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';
import { FishAvatar } from './fish-avatar';
import { GeneratedPostCover } from './generated-post-cover';
import type { CoverStyle } from '@/utils/cover-style';
export { FishAvatar } from './fish-avatar';

export function Screen({ refreshing = false, onRefresh, children, style, quiet = false, keyboardShouldPersistTaps = 'never' }: PropsWithChildren<{ refreshing?: boolean; onRefresh?: () => void; style?: StyleProp<ViewStyle>; quiet?: boolean; keyboardShouldPersistTaps?: 'always' | 'never' | 'handled' }>) {
  const dark = useColorScheme() === 'dark';
  const styles = sheets[dark ? 'dark' : 'light'];
  const theme = useTheme();

  return (
    <ScrollView
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      style={{ flex: 1, backgroundColor: quiet && !dark ? '#FFFFFF' : theme.background }}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      {!quiet ? <View style={styles.ambientLayer}>
        <View style={[styles.ambientCircle, styles.ambientMint, { backgroundColor: theme.primarySoft }]} />
        <View style={[styles.ambientCircle, styles.ambientPeach, { backgroundColor: theme.accentSoft }]} />
        <View style={[styles.ambientTile, { backgroundColor: theme.yellowSoft }]} />
        <View style={[styles.ambientDot, styles.ambientDotOne, { backgroundColor: theme.primary }]} />
        <View style={[styles.ambientDot, styles.ambientDotTwo, { backgroundColor: theme.accent }]} />
        <View style={[styles.ambientDot, styles.ambientDotThree, { backgroundColor: theme.primary }]} />
      </View> : null}
      <SafeAreaView edges={['top']} style={[styles.screenContent, style]}>{children}</SafeAreaView>
    </ScrollView>
  );
}

export function MobileTopBar({ title, subtitle, onBack, action }: { title: string; subtitle?: string; onBack: () => void; action?: ReactNode }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();

  return (
    <View style={[styles.mobileTopBar, { backgroundColor: theme.backgroundElement, borderBottomColor: theme.border }]}> 
      <Pressable accessibilityRole="button" accessibilityLabel="返回" onPress={onBack} style={({ pressed }) => [styles.mobileTopBarButton, { opacity: pressed ? 0.5 : 1 }]}> 
        <ThemedText style={styles.mobileTopBarBack}>‹</ThemedText>
      </Pressable>
      <View style={styles.mobileTopBarCenter}>
        <ThemedText type="smallBold" style={styles.mobileTopBarTitle}>{title}</ThemedText>
        {subtitle ? <ThemedText themeColor="textSecondary" style={styles.mobileTopBarSubtitle}>{subtitle}</ThemedText> : null}
      </View>
      <View style={styles.mobileTopBarAction}>{action}</View>
    </View>
  );
}

export function PageHeader({ eyebrow, title, description, showSearchAction = false, onClose }: { eyebrow?: string; title: string; description?: string; showSearchAction?: boolean; onClose?: () => void }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isNarrow = width < 360;
  const brand = eyebrow ? (
    <View style={styles.brandRow}>
      <FishAvatar size={32} />
      <ThemedText themeColor="primary" style={styles.eyebrow}>{eyebrow}</ThemedText>
      {!isNarrow ? <View style={styles.brandRule} /> : null}
      {!isNarrow ? <ThemedText type="small" themeColor="textSecondary">电商人的社区</ThemedText> : null}
    </View>
  ) : null;
  const headerAction = showSearchAction ? (
    <Link href="/search" asChild>
      <Pressable
        accessibilityLabel="全站搜索"
        style={StyleSheet.flatten([styles.compactSearch, { backgroundColor: theme.primary, borderColor: theme.primary }])}>
        <ThemedText style={styles.compactSearchIcon}>⌕</ThemedText>
      </Pressable>
    </Link>
  ) : onClose ? (
    <Pressable accessibilityRole="button" accessibilityLabel="关闭" onPress={onClose} style={[styles.compactSearch, styles.compactClose, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <ThemedText themeColor="primary" style={styles.compactCloseIcon}>×</ThemedText>
    </Pressable>
  ) : null;

  return (
    <View style={styles.header}>
      {brand && headerAction ? (
        <View style={styles.headerTopRow}>
          {brand}
          {headerAction}
        </View>
      ) : brand}
      <View style={styles.pageTitleRow}>
        <View style={styles.titleLockup}>
          <View style={[styles.titleUnderline, { backgroundColor: theme.yellowSoft }]} />
          <ThemedText style={styles.pageTitle}>{title}</ThemedText>
        </View>
        {!brand ? headerAction : null}
      </View>
      {description ? (
        <ThemedText themeColor="textSecondary" style={styles.description}>
          {description}
        </ThemedText>
      ) : null}
    </View>
  );
}


export function SectionHeader({ title, action }: { title: string; action?: string }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleLockup}>
        <View style={styles.sectionMarker}><View style={styles.sectionMarkerDot} /></View>
        <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
      </View>
      {action ? (
        <View style={styles.sectionAction}>
          <ThemedText type="smallBold" themeColor="primary">{action}</ThemedText>
          <ThemedText themeColor="primary">›</ThemedText>
        </View>
      ) : null}
    </View>
  );
}

export function Chip({ children, selected = false, onPress, disabled = false }: PropsWithChildren<{ selected?: boolean; onPress?: () => void; disabled?: boolean }>) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();

  const content = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.primary : theme.backgroundElement,
          borderColor: selected ? theme.primary : theme.border,
          opacity: disabled ? 0.45 : 1,
        },
      ]}>
      <ThemedText type="small" themeColor={selected ? undefined : 'textSecondary'} style={selected ? styles.selectedChipText : undefined}>
        {children}
      </ThemedText>
    </View>
  );

  return onPress ? <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}>{content}</Pressable> : content;
}



export function PostCover({
  title,
  imageUrl,
  kind = imageUrl ? 'image' : 'generated',
  mediaCount,
  durationLabel,
  seed,
  style,
  thumbnail = false,
  readingPreview = false,
  coverStyle,
  coverText,
  onCoverOverflow,
  onImageLoad,
  onLongPress,
  onRetry,
}: {
  title: string;
  imageUrl?: string;
  kind?: 'generated' | 'image' | 'video';
  mediaCount?: number;
  durationLabel?: string;
  seed?: string;
  style?: StyleProp<ViewStyle>;
  thumbnail?: boolean;
  readingPreview?: boolean;
  coverStyle?: CoverStyle;
  coverText?: string;
  onCoverOverflow?: (value: boolean) => void;
  onLongPress?: () => void;
  onImageLoad?: (width: number, height: number) => void;
  onRetry?: () => void;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const isMedia = kind !== 'generated' && Boolean(imageUrl);

  return (
    <View style={[styles.postCover, thumbnail && styles.coverThumbnail, style]}>
      {isMedia ? (
        <>
          <ContentImage uri={imageUrl!} label={`帖子图片：${title}`} contentFit={readingPreview ? 'contain' : 'cover'} onLoad={onImageLoad} onLongPress={onLongPress} />
          {kind === 'video' ? (
            <View style={styles.videoPlay}><ThemedText style={styles.videoPlayIcon}>▶</ThemedText></View>
          ) : null}
          {durationLabel ? (
            <View style={styles.durationBadge}><ThemedText type="smallBold" style={styles.mediaBadgeText}>{durationLabel}</ThemedText></View>
          ) : null}
          {(mediaCount ?? 0) > 1 ? (
            <View style={styles.mediaCountBadge}><ThemedText type="smallBold" style={styles.mediaBadgeText}>▣ {mediaCount}</ThemedText></View>
          ) : null}
        </>
      ) : kind === 'generated' ? (
        <GeneratedPostCover onOverflow={onCoverOverflow} title={coverText?.trim() || title} seed={seed} coverStyle={coverStyle} thumbnail={thumbnail} />
      ) : <View accessibilityLabel="媒体预览暂不可用" style={styles.imagePlaceholder}>
        <ThemedText style={styles.imageHint}>媒体预览暂不可用</ThemedText>
        {onRetry ? <Pressable accessibilityRole="button" accessibilityLabel="重新读取帖子图片" onPress={event => { event.stopPropagation(); onRetry(); }} style={styles.stateRetry}><ThemedText style={styles.imageHint}>重新加载</ThemedText></Pressable> : null}
      </View>}
    </View>
  );
}


export function Field({ label, error, multiline = false, appearance = 'default', ...props }: { label: string; error?: string; multiline?: boolean; appearance?: 'default' | 'quiet' } & TextInputProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold" style={styles.fieldLabel}>{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        {...props}
        placeholderTextColor={theme.textSecondary}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.multiline,
          { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: error ? theme.error : theme.border },
          appearance === 'quiet' && { backgroundColor: night?.inset ?? '#F7F8FA', borderColor: error ? theme.error : night?.inset ?? '#E8EBF0', borderRadius: 12, shadowOpacity: 0 },
        ]}
      />
      {error ? <ThemedText type="small" themeColor="error" accessibilityLiveRegion="polite">{error}</ThemedText> : null}
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled = false, busy = false }: { label: string; onPress?: () => void; disabled?: boolean; busy?: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={busy || disabled ? undefined : onPress}
      style={({ pressed }) => [styles.primaryButton, { backgroundColor: theme.primary, opacity: busy ? 0.65 : disabled ? 0.45 : pressed ? 0.8 : 1 }]}>
      <ThemedText style={styles.primaryButtonLabel}>{label}</ThemedText>
    </Pressable>
  );
}

export function LoadingState({ label = '正在加载…', variant = 'inline' }: { label?: string; variant?: 'inline' | 'list' | 'feed' | 'detail' }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();
  return (
    <View accessibilityLabel={label} accessibilityState={{ busy: true }} style={styles.loadingState}>
      <View style={styles.loadingCaption}><ActivityIndicator size="small" color={theme.primaryStrong} /><ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">{label}</ThemedText></View>
      {variant !== 'inline' ? <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={variant === 'feed' ? styles.skeletonGrid : styles.skeletonStack}>
        {Array.from({ length: variant === 'feed' ? 4 : variant === 'detail' ? 1 : 3 }, (_, index) => <View key={index} style={[styles.skeletonCard, variant === 'feed' && styles.skeletonTile]}>
          {variant === 'feed' || variant === 'detail' ? <View style={[styles.skeletonBlock, { aspectRatio: index % 2 ? 1.15 : 1, width: variant === 'detail' ? '60%' : '100%' }]} /> : <View style={styles.skeletonAvatar} />}
          <View style={styles.skeletonCopy}><View style={[styles.skeletonLine, { width: '76%' }]} /><View style={[styles.skeletonLine, { width: '48%', height: 9 }]} /></View>
        </View>)}
      </View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry, compact = false, title = '暂时无法加载', retryLabel = '重试' }: { message: string; onRetry: () => void; compact?: boolean; title?: string; retryLabel?: string }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();
  return (
    <View style={[styles.stateBox, compact && styles.compactState, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      {!compact ? <View style={styles.stateAccent} /> : null}
      <ThemedText style={styles.stateTitle}>{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite" style={styles.stateDescription}>{message}</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel={retryLabel} onPress={onRetry} style={({ pressed }) => [styles.stateRetry, { opacity: pressed ? 0.6 : 1 }]}><ThemedText type="smallBold" themeColor="primary">{retryLabel}</ThemedText></Pressable>
    </View>
  );
}

// Read-only image retry never republishes content, replaces it with invented art,
// or lets the enclosing post-card tap swallow the retry action.
type ContentImageProps = { uri: string; label: string; contentFit?: 'cover' | 'contain'; cachePolicy?: 'none' | 'disk' | 'memory'; onLoad?: (width: number, height: number) => void; onRetry?: () => void; onLongPress?: () => void };
export function ContentImage({ uri, ...props }: ContentImageProps) {
  return <ContentImageAttempt key={uri} uri={uri} {...props} />;
}
function ContentImageAttempt({ uri, label, contentFit = 'cover', cachePolicy = 'disk', onLoad, onRetry, onLongPress }: ContentImageProps) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [source, setSource] = useState(uri);
  const retrying = useRef(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (phase !== 'loading') return;
    const timer = setTimeout(() => setPhase('error'), 20_000);
    return () => clearTimeout(timer);
  }, [phase, attempt]);
  return <View style={StyleSheet.absoluteFill}>
    <Image key={attempt} source={attempt ? source : postMediaRepository.source(source)} accessibilityLabel={label} draggable={false} contentFit={contentFit} cachePolicy={attempt ? 'none' : postMediaRepository.path(uri) ? 'memory' : cachePolicy} transition={120} style={StyleSheet.absoluteFill}
      onLoad={({ source }) => { setPhase('ready'); onLoad?.(source.width, source.height); }} onError={() => setPhase('error')} />
    {phase !== 'ready' ? <View style={styles.imagePlaceholder}>
      <View style={styles.imageGlyph}><View style={styles.imageSun} /><View style={styles.imageHill} /></View>
      {phase === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="重试加载图片" onLongPress={onLongPress} delayLongPress={450} onPress={event => {
        event.stopPropagation(); if (retrying.current) return; setPhase('loading'); onRetry?.();
        if (!postMediaRepository.path(uri)) { setAttempt(value => value + 1); return; }
        retrying.current = true;
        void postMediaRepository.renew(uri).then(next => { if (live.current) { setSource(next); setPhase('loading'); setAttempt(value => value + 1); } }, () => { if (live.current) setPhase('error'); }).finally(() => { retrying.current = false; });
      }} style={styles.stateRetry}><ThemedText style={styles.imageHint}>图片加载失败 · 重试</ThemedText></Pressable> : <ThemedText accessibilityLiveRegion="polite" style={styles.imageHint}>图片加载中…</ThemedText>}
    </View> : null}
  </View>;
}

export function ActionNotice({ message, tone = 'error' }: { message: string; tone?: 'error' | 'uncertain' | 'success' | 'info' }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  return <View style={[styles.actionNotice, tone === 'error' && styles.actionNoticeError, tone === 'uncertain' && styles.actionNoticeUncertain]}>
    <ThemedText type="small" accessibilityLiveRegion="polite" style={[styles.actionNoticeText, tone === 'error' && { color: night?.danger ?? '#9D343C' }]}>{message}</ThemedText>
  </View>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();
  return (
    <View style={[styles.stateBox, styles.emptyState, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}> 
      <View style={styles.emptyOrnaments}>
        <View style={[styles.emptyDot, { backgroundColor: theme.accentSoft }]} />
        <View style={[styles.emptyRing, { borderColor: theme.primarySoft }]} />
      </View>
      <View style={[styles.emptyIcon, { backgroundColor: theme.primarySoft }]}> 
        <FishAvatar size={46} />
      </View>
      <ThemedText style={styles.stateTitle}>{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.stateDescription}>{description}</ThemedText>
    </View>
  );
}


const sheets = byScheme(night => StyleSheet.create({
  scrollContent: { flexGrow: 1, alignItems: 'center', overflow: 'hidden' },
  ambientLayer: { position: 'absolute', top: 0, left: 0, right: 0, height: 310, overflow: 'hidden', pointerEvents: 'none' },
  ambientCircle: { position: 'absolute', borderRadius: 999, opacity: 0.38 },
  ambientMint: { width: 320, height: 320, right: -116, top: -178, opacity: 0.72 },
  ambientPeach: { width: 180, height: 180, left: -112, top: 82, opacity: 0.35 },
  ambientTile: { position: 'absolute', width: 72, height: 72, borderRadius: 22, right: 90, top: -40, opacity: 0.72, transform: [{ rotate: '18deg' }] },
  ambientDot: { position: 'absolute', borderRadius: 99, opacity: 0.55 },
  ambientDotOne: { width: 7, height: 7, right: 30, top: 142 },
  ambientDotTwo: { width: 9, height: 9, left: 34, top: 183 },
  ambientDotThree: { width: 4, height: 4, left: 55, top: 164 },
  screenContent: { width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, paddingBottom: BottomTabInset, gap: 21 },
  header: { gap: 6, paddingTop: Spacing.two, paddingBottom: 2 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three, marginBottom: 5 },
  pageTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  brandRule: { width: 1, height: 15, backgroundColor: night?.border ?? '#D5DDE8', marginHorizontal: 1 },
  compactSearch: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', shadowColor: Brand.blue, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 3, transform: [{ rotate: '3deg' }] },
  compactSearchIcon: { color: Brand.onBlue, fontSize: 24, lineHeight: 28, transform: [{ rotate: '-18deg' }] },
  compactClose: { shadowOpacity: 0.08, transform: [{ rotate: '-3deg' }] },
  compactCloseIcon: { fontSize: 25, lineHeight: 28, fontWeight: '600' },
  eyebrow: { fontSize: 14, fontWeight: '800', letterSpacing: 0.8 },
  titleLockup: { alignSelf: 'flex-start', position: 'relative' },
  titleUnderline: { position: 'absolute', left: 3, right: -7, bottom: 3, height: 10, borderRadius: 6, opacity: 0.85, transform: [{ rotate: '-1.5deg' }] },
  pageTitle: { fontFamily: Fonts.rounded, fontSize: 31, lineHeight: 39, fontWeight: '900', letterSpacing: -0.8 },
  description: { fontSize: 15, lineHeight: 23, maxWidth: 560 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitleLockup: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  sectionMarker: { width: 13, height: 22, borderRadius: 5, backgroundColor: Brand.blue, transform: [{ rotate: '9deg' }], alignItems: 'center', justifyContent: 'center' },
  sectionMarkerDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: Brand.yellow },
  sectionTitle: { fontFamily: Fonts.rounded, fontSize: 20, lineHeight: 28, fontWeight: '900', letterSpacing: -0.35 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  chip: { borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: 15, paddingVertical: 9, shadowColor: Brand.blue, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 7 },
  selectedChipText: { color: Brand.onBlue, fontWeight: '700' },
  postCover: { width: '100%', aspectRatio: 1, borderRadius: 16, borderWidth: 1, borderColor: night?.border ?? '#E7E9ED', overflow: 'hidden', position: 'relative', justifyContent: 'center', backgroundColor: night?.inset ?? '#FAFAF8' },
  coverThumbnail: { borderRadius: 12, shadowOpacity: 0 },
  videoPlay: { position: 'absolute', left: '50%', top: '50%', width: 48, height: 48, marginLeft: -24, marginTop: -24, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16,22,32,0.62)' },
  videoPlayIcon: { color: '#FFFFFF', fontSize: 18, lineHeight: 22, marginLeft: 3 },
  durationBadge: { position: 'absolute', right: 9, bottom: 9, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4, backgroundColor: 'rgba(16,22,32,0.68)' },
  mediaCountBadge: { position: 'absolute', right: 9, top: 9, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4, backgroundColor: 'rgba(16,22,32,0.68)' },
  mediaBadgeText: { color: '#FFFFFF', fontSize: 10, lineHeight: 13 },
  mobileTopBar: { minHeight: 52, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mobileTopBarButton: { width: 52, height: 44, alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 6 },
  mobileTopBarBack: { fontSize: 35, lineHeight: 38, fontWeight: '300' },
  mobileTopBarCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  mobileTopBarTitle: { letterSpacing: 0.35 },
  mobileTopBarSubtitle: { fontSize: 11, lineHeight: 14 },
  mobileTopBarAction: { width: 62, alignItems: 'flex-end', justifyContent: 'center' },
  field: { gap: 9 },
  fieldLabel: { paddingLeft: 2 },
  input: { borderWidth: 1, borderRadius: 18, minHeight: 54, paddingHorizontal: 15, paddingVertical: 13, fontSize: 16, shadowColor: Brand.blue, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.035, shadowRadius: 10 },
  multiline: { minHeight: 180, textAlignVertical: 'top' },
  primaryButton: { minHeight: 54, borderRadius: 16, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  primaryButtonLabel: { color: Brand.onBlue, fontFamily: Fonts.rounded, fontWeight: '900', letterSpacing: 0.2 },
  stateBox: { borderWidth: 1, borderColor: 'transparent', borderRadius: 20, padding: Spacing.four, alignItems: 'center', gap: Spacing.two },
  compactState: { paddingVertical: 12, paddingHorizontal: 16, gap: 3 },
  stateAccent: { width: 28, height: 4, borderRadius: 2, backgroundColor: Brand.blue, marginBottom: 8 },
  stateRetry: { minHeight: 44, minWidth: 72, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: 13, backgroundColor: night?.tint ?? Brand.blueSoft, marginTop: 4 },
  loadingState: { width: '100%', gap: 16, paddingVertical: 16 },
  loadingCaption: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, minHeight: 28 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  skeletonStack: { gap: 12 },
  skeletonCard: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 18, backgroundColor: night?.surface ?? '#FFFFFF', alignItems: 'center', overflow: 'hidden' },
  skeletonTile: { width: '48%', flexDirection: 'column', padding: 8, alignItems: 'stretch' },
  skeletonBlock: { backgroundColor: night?.inset ?? '#EDF3F4', borderRadius: 12, maxHeight: 300 },
  skeletonAvatar: { width: 42, height: 42, borderRadius: 15, backgroundColor: night?.inset ?? '#EDF3F4' },
  skeletonCopy: { flex: 1, minWidth: 0, width: '100%', gap: 10, paddingVertical: 6 },
  skeletonLine: { height: 12, borderRadius: 6, backgroundColor: night?.inset ?? '#EDF3F4' },
  imagePlaceholder: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 8, backgroundColor: night?.inset ?? '#F1F6F6' },
  imageGlyph: { width: 34, height: 28, borderRadius: 7, borderWidth: 1.5, borderColor: night?.border ?? '#B5CFD3', overflow: 'hidden' },
  imageSun: { width: 6, height: 6, borderRadius: 3, position: 'absolute', right: 6, top: 5, backgroundColor: night?.border ?? '#B5CFD3' },
  imageHill: { width: 23, height: 23, position: 'absolute', left: 0, bottom: -15, backgroundColor: night?.border ?? '#B5CFD3', transform: [{ rotate: '45deg' }] },
  imageHint: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#526E73', textAlign: 'center' },
  actionNotice: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: night?.tint ?? Brand.blueSoft },
  actionNoticeError: { backgroundColor: night?.inset ?? '#FFF4F3' }, actionNoticeUncertain: { backgroundColor: night?.warm ?? Brand.yellowSoft },
  actionNoticeText: { color: night?.ink ?? Brand.onBlue, lineHeight: 21 },
  emptyState: { paddingVertical: 30, overflow: 'hidden' },
  emptyOrnaments: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  emptyDot: { position: 'absolute', width: 58, height: 58, borderRadius: 29, right: -19, top: -20 },
  emptyRing: { position: 'absolute', width: 70, height: 70, borderRadius: 35, borderWidth: 12, left: -31, bottom: -28, opacity: 0.65 },
  emptyIcon: { width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 4, transform: [{ rotate: '-3deg' }] },
  stateTitle: { fontSize: 18, fontWeight: '800' },
  stateDescription: { textAlign: 'center', maxWidth: 420 },
}));

