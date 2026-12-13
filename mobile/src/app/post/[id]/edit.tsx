import { filteredContentMessage } from '@/utils/moderation';
import { PostMediaSelection } from '@/components/post-media-selection';
import { usePublishEntry } from '@/components/publish-entry';
import type { EditablePostImage } from '@/data/image-edit';
import { MAX_POST_IMAGES } from '@/utils/publish-draft';
import { Link, router, useLocalSearchParams, useNavigation } from 'expo-router';
import { usePreventRemove, type NavigationAction } from 'expo-router/react-navigation';
import { type PropsWithChildren, type ReactNode, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { ActionNotice, EmptyState, ErrorState, Field, LoadingState, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog';
import { TextCoverFlow, type TextCoverStep } from '@/components/text-cover-flow';
import { MentionSuggestions } from '@/components/mention-suggestions';
import { useMentionService } from '@/hooks/use-mention-service';
import { useOwnedPostService } from '@/hooks/use-owned-post-service';
import { activeMention, insertMention } from '@/utils/body-mentions';
import { prepareCoverText } from '@/utils/cover-style';
import { communityRepository, type OwnedPostTaxonomy, type OwnedMediaEdit, type OwnedMediaRow, type TagOption } from '@/data/community-repository';
import type { PostPreview } from '@/data/fixtures';
import { usePost } from '@/hooks/use-content';
import { useTheme } from '@/hooks/use-theme';
import { useWebUnsavedWarning } from '@/hooks/use-web-unsaved-warning';
import { hasUnsavedPostEdit, sameTaxonomy } from '@/utils/post-edit';
import { bodyWithLegacyTags, prepareBodyTags } from '@/utils/body-tags';
import { bodyTagSource, changedBodyCursor, parseBodyReferences, rebaseBodyReferences, serializeBodyReferences } from '@/utils/body-references';
import { HashtagInput } from '@/components/hashtag-input';
import { TagSuggestions } from '@/components/tag-suggestions';
import { insertSuggestedTag } from '@/utils/tag-recommendations';

export default function EditPostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, isLoading: isAuthLoading, isConfigured } = useAuth();
  const { data: post, isLoading, error, retry } = usePost(id);

  if (isAuthLoading || isLoading) return <EditScaffold><LoadingState label="正在准备…" /></EditScaffold>;
  if (!isConfigured || !session) {
    return (
      <EditScaffold>
        <EmptyState title="需要登录" description="只有内容作者本人可以编辑。" />
        <Link href="/sign-in" asChild>
          <Pressable style={styles.loginAction}><ThemedText type="smallBold" themeColor="primary">登录账户</ThemedText></Pressable>
        </Link>
      </EditScaffold>
    );
  }
  if (error) return <EditScaffold><ErrorState message={error} onRetry={retry} /></EditScaffold>;
  if (!post || post.authorId !== session.user.id) return <EditScaffold><EmptyState title="无法编辑这篇内容" description="它可能不存在，或不属于当前账户。" /></EditScaffold>;

  return <OwnedPostEditor key={post.id} post={post} authorId={session.user.id} />;
}

function OwnedPostEditor({ post, authorId }: { post: PostPreview; authorId: string }) {
  const postService = useOwnedPostService(authorId, post.id);
  const { openImages, mediaBusy } = usePublishEntry();
  const [mediaEnabled, setMediaEnabled] = useState(false), [mediaError, setMediaError] = useState(false), [mediaRevision, setMediaRevision] = useState(0);
  useEffect(() => { let active = true; communityRepository.mediaEditsEnabled().then(value => { if (active) { setMediaEnabled(value); setMediaError(false); } }, () => { if (active) setMediaError(true); }); return () => { active = false; }; }, [mediaRevision]);
  const initialImages: EditablePostImage[] = (post.mediaImages ?? []).flatMap(image => image.url && image.width && image.height ? [{ uri: image.url, width: image.width, height: image.height, mimeType: image.mimeType, storagePath: image.path }] : []);
  const mediaComplete = post.coverKind !== 'video' && initialImages.length === (post.mediaCount ?? 0);
  const [images, setImages] = useState(initialImages), [editingImage, setEditingImage] = useState(false);
  const uploaded = useRef(new Map<string, OwnedMediaRow>());
  const [checkingMedia, setCheckingMedia] = useState(false);
  const [mediaIntent, setMediaIntent] = useState<OwnedMediaEdit | null>(null);
  const mediaDirty = JSON.stringify(images.map(image => [image.storagePath, image.uri])) !== JSON.stringify(initialImages.map(image => [image.storagePath, image.uri]));
  const ordinary = !post.event && post.type !== '活动';
  const mentionService = useMentionService(authorId);
  const [mentionVisible, setMentionVisible] = useState(false);
  const [bodyTop, setBodyTop] = useState(0);
  const [mentionsRequested, setMentionsRequested] = useState(false);
  const navigation = useNavigation();
  const [title, setTitle] = useState(post.title);
  const [coverText, setCoverText] = useState(post.coverText ?? '');
  const [editingCover, setEditingCover] = useState(false);
  const [coverStep, setCoverStep] = useState<TextCoverStep>('writing');
  const coverChanged = coverText.trim() !== (post.coverText ?? '');
  const initialBody = parseBodyReferences((post.body ?? post.excerpt).replace(/\\n/g, '\n'));
  const [writing, setWriting] = useState(initialBody);
  const input = useRef<TextInput>(null);
  const [selection, setSelection] = useState({ start: initialBody.text.length, end: initialBody.text.length });
  const [requestedSelection, setRequestedSelection] = useState<{ start: number; end: number }>();
  const body = writing.text;
  const setBody = (text: string) => { const cursor = changedBodyCursor(body, text); setSelection({ start: cursor, end: cursor }); setWriting(current => ({ text, references: rebaseBodyReferences(current.text, text, current.references) })); };
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [original, setOriginal] = useState<OwnedPostTaxonomy | null>(null);
  const [baseBody, setBaseBody] = useState(initialBody.text);
  const initialized = useRef(false);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [suggestionTags, setSuggestionTags] = useState<TagOption[]>([]);
  const [taxonomyLoading, setTaxonomyLoading] = useState(true);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const saving = useRef(false);
  const [saved, setSaved] = useState(false);
  const [pendingAction, setPendingAction] = useState<NavigationAction | null>(null);
  const dirty = mediaDirty || Boolean(mediaIntent) || hasUnsavedPostEdit({ title: post.title, body: baseBody }, { title, body }) || coverChanged || JSON.stringify(writing.references) !== JSON.stringify(initialBody.references);

  // Keep the submitted form in place while the server is processing it.
  usePreventRemove(!saved && (dirty || isSaving || editingCover || editingImage || mediaBusy), ({ data }) => {
    if (saving.current || editingImage || mediaBusy) return;
    if (editingCover) { if (coverStep === 'style') setCoverStep('writing'); else setEditingCover(false); }
    else setPendingAction(data.action);
  });

  useEffect(() => {
    if (saved) router.replace({ pathname: '/post/[id]', params: { id: post.id } });
  }, [saved, post.id]);

  useWebUnsavedWarning(!saved && (dirty || isSaving));

  useEffect(() => {
    let active = true;
    Promise.all([communityRepository.getOwnedPostTaxonomy(authorId, post.id), communityRepository.listTags()])
      .then(([current, availableTags]) => {
        if (!active) return;
        setOriginal(current);
        setSuggestionTags(availableTags);
        const activeIds = new Set(availableTags.map(tag => tag.id));
        setTags([...availableTags, ...current.tags.filter(tag => !tag.labelUnavailable && !activeIds.has(tag.id))]);
        if (!initialized.current) {
          const parsed = parseBodyReferences((post.body ?? post.excerpt).replace(/\\n/g, '\n'));
          const nextBody = bodyWithLegacyTags(parsed.text, current.tags.filter(tag => !tag.labelUnavailable).map(tag => tag.label));
          setWriting({ text: nextBody, references: parsed.references }); setBaseBody(nextBody); initialized.current = true;
        }
      })
      .catch(() => { if (active) setTaxonomyError('标签加载失败，原内容仍保留，请重试。'); })
      .finally(() => { if (active) setTaxonomyLoading(false); });
    return () => { active = false; };
  }, [authorId, post.id, post.body, post.excerpt, revision]);

  const save = async () => {
    if (saving.current || editingImage || mediaBusy || taxonomyLoading || taxonomyError || !original) return;
    if (mediaIntent) {
      saving.current = true; setIsSaving(true); setCheckingMedia(true); setMessage(null);
      try {
        if (await communityRepository.checkOwnedPostMedia(authorId, mediaIntent)) setSaved(true);
        else { setMediaIntent(null); setMessage('尚未保存，修改已保留，可以再次保存。'); }
      } catch (reason) { setMessage(reason instanceof Error ? reason.message : '暂时无法核对，修改仍保留。'); }
      finally { saving.current = false; setIsSaving(false); setCheckingMedia(false); }
      return;
    }
    if (title.trim().length < 4) return setMessage('标题至少需要 4 个字。');
    if (!body.trim()) return setMessage('正文不能为空。');
    if (postService.state?.visibility !== 'only_me' && mentionsRequested && writing.references.some(ref => ref.kind === 'person') && mentionService.phase !== 'ready') return setMessage('@提醒服务暂时无法确认，请重试；修改仍保留。');
    setIsSaving(true);
    saving.current = true;
    setMessage(null);
    try {
      // RLS may hide inactive labels. Keep those exact IDs without inventing
      // a visible #保留标签 or collapsing distinct associations into one name.
      const selection = prepareBodyTags(bodyTagSource(body, writing.references), tags, original.tags.filter(tag => tag.labelUnavailable).map(tag => tag.id));
      const nextTaxonomy = { topicCode: original.topicCode, ...selection };
      const taxonomy = original && !sameTaxonomy(original, nextTaxonomy) ? nextTaxonomy : undefined;
      if (coverChanged) prepareCoverText(coverText);
      if (mediaDirty) {
        if (!mediaEnabled || !mediaComplete || !post.updatedAt) throw Error('图片编辑状态暂时无法确认，修改仍保留，请重新加载。');
        const media = await communityRepository.prepareOwnedPostImages(authorId, post.id, images, uploaded.current);
        const intent: OwnedMediaEdit = { postId: post.id, revision: post.updatedAt, title, body: serializeBodyReferences(body, writing.references), media, taxonomy, ...(coverChanged ? { coverText } : {}) };
        setMediaIntent(intent);
        await communityRepository.saveOwnedPostMedia(intent);
        setMediaIntent(null); setSaved(true); return;
      }
      await communityRepository.updateOwnedPost(authorId, post.id, title, serializeBodyReferences(body, writing.references), taxonomy, coverChanged ? coverText : undefined, mentionService.phase === 'ready', ordinary && postService.phase === 'ready' && postService.state?.section === 'active' && postService.state.manageable);
      setSaved(true);
    } catch (reason) {
      if (reason instanceof Error && reason.message === filteredContentMessage) setMediaIntent(null);
      setMessage(reason instanceof Error ? reason.message : '保存失败，请稍后再试。');
    } finally {
      setIsSaving(false);
      saving.current = false;
    }
  };

  if (ordinary && post.status === 'archived' && (postService.phase !== 'ready' || !postService.state?.manageable || postService.state.section !== 'active')) return <EditScaffold>
    {postService.phase === 'loading' ? <LoadingState label="正在读取帖子状态…" /> : postService.phase === 'error' ? <ErrorState message="帖子状态加载失败，原内容仍保留。" onRetry={postService.retry} /> : <><EmptyState title="请先恢复这篇帖子" description="存档或回收站中的内容恢复后才可编辑。" /><Link href={{ pathname: '/post/[id]/manage', params: { id: post.id } }} asChild><Pressable style={styles.loginAction}><ThemedText themeColor="primary">管理帖子</ThemedText></Pressable></Link></>}
  </EditScaffold>;
  if (editingCover) return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
      <TextCoverFlow step={coverStep} title={title} coverText={coverText} coverStyle={post.coverStyle} disabled={isSaving} onTextChange={setCoverText}
        onBack={() => { if (coverStep === 'style') setCoverStep('writing'); else setEditingCover(false); }}
        nextLabel={coverStep === 'style' ? '完成' : '下一步'} onNext={() => { if (coverStep === 'writing') setCoverStep('style'); else setEditingCover(false); }} />
    </SafeAreaView>
  </KeyboardAvoidingView>;

  return (
    <EditScaffold scrollToBody={mentionVisible ? bodyTop : undefined} footer={<View style={mentionVisible ? styles.mentionDock : undefined}><MentionSuggestions notify={postService.state?.visibility !== 'only_me'} body={body} references={writing.references} selection={selection} service={mentionService} disabled={isSaving || Boolean(mediaIntent) || taxonomyLoading || Boolean(taxonomyError)} onVisibilityChange={setMentionVisible} onChoose={(person, token) => {
      if (saving.current || mentionService.phase !== 'ready') return;
      try {
        const result = insertMention(body, writing.references, selection, token, person);
        if (!result) return;
        setWriting({ text: result.text, references: result.references }); setMentionsRequested(true); setSelection({ start: result.cursor, end: result.cursor }); setRequestedSelection({ start: result.cursor, end: result.cursor }); setMessage(null); input.current?.focus();
      } catch (reason) { setMessage(reason instanceof Error ? reason.message : '未能关联用户，正文仍保留。'); }
    }} /></View>}>
      {mediaEnabled && mediaComplete ? <PostMediaSelection images={images} disabled={isSaving || Boolean(mediaIntent) || mediaBusy} onBusyChange={setEditingImage} onChange={setImages} onAdd={() => openImages(next => setImages(current => [...current, ...next].slice(0, MAX_POST_IMAGES)), MAX_POST_IMAGES - images.length)} /> : null}
      {mediaError ? <Pressable accessibilityRole="button" onPress={() => setMediaRevision(value => value + 1)} style={styles.loginAction}><ThemedText themeColor="primary">重试图片编辑服务</ThemedText></Pressable> : null}
      <Field label="标题" placeholder="内容标题" value={title} onChangeText={setTitle} editable={!isSaving && !mediaIntent && !taxonomyLoading && !taxonomyError} maxLength={160} />
      {post.coverKind === 'generated' ? <>
        <Pressable accessibilityRole="button" disabled={isSaving || Boolean(mediaIntent) || taxonomyLoading || Boolean(taxonomyError)} onPress={() => { setCoverStep('writing'); setEditingCover(true); }} style={styles.coverAction}><ThemedText type="smallBold" themeColor="primary">编辑封面文案</ThemedText></Pressable>
      </> : null}
      <ThemedText type="smallBold">正文</ThemedText>
      <View onLayout={event => setBodyTop(event.nativeEvent.layout.y)}><HashtagInput inputRef={input} selection={requestedSelection} onSelectionChange={event => { setSelection(event.nativeEvent.selection); if (requestedSelection && (event.nativeEvent.selection.start !== requestedSelection.start || event.nativeEvent.selection.end !== requestedSelection.end)) setRequestedSelection(undefined); }} accessibilityLabel="正文" placeholder="写下内容，用 #标签 标记…" references={writing.references} knownLabels={tags.map(tag => tag.label)} style={styles.bodyInput} value={body} onChangeText={value => { setRequestedSelection(undefined); setBody(value); }} editable={!isSaving && !mediaIntent && !taxonomyLoading && !taxonomyError} multiline maxLength={30000} /></View>
      <TagSuggestions title={title} body={body} references={writing.references} tags={suggestionTags} cursor={selection.start} disabled={isSaving || Boolean(mediaIntent) || taxonomyLoading || Boolean(taxonomyError) || Boolean(activeMention(body, writing.references, selection))} onChoose={tag => {
        if (saving.current || taxonomyLoading || taxonomyError) return;
        try {
          const result = insertSuggestedTag(body, writing.references, tag.label, selection, tags.map(tag => tag.label), original?.tags.filter(tag => tag.labelUnavailable).length ?? 0);
          if (!tags.some(value => value.id === tag.id)) setTags(current => [...current, { id: tag.id, label: tag.label, slug: tag.slug ?? '' }]);
          setWriting({ text: result.text, references: result.references }); setSelection({ start: result.cursor, end: result.cursor }); setRequestedSelection({ start: result.cursor, end: result.cursor }); setMessage(null); input.current?.focus();
        } catch (reason) { setMessage(reason instanceof Error ? reason.message : '标签未加入，正文仍保留。'); }
      }} />
      {taxonomyError ? <>
          <ThemedText type="small" themeColor="error">{taxonomyError}</ThemedText>
          <Pressable accessibilityRole="button" onPress={() => { setTaxonomyLoading(true); setTaxonomyError(null); setRevision((value) => value + 1); }} style={styles.loginAction}><ThemedText themeColor="primary">重新加载</ThemedText></Pressable>
        </> : null}
      {message ? <ActionNotice message={message} /> : null}
      {postService.state?.visibility !== 'only_me' && mentionsRequested && writing.references.some(ref => ref.kind === 'person') && ['missing', 'error'].includes(mentionService.phase) ? <Pressable accessibilityRole="button" onPress={mentionService.retry} style={styles.loginAction}><ThemedText themeColor="primary">重试@提醒服务</ThemedText></Pressable> : null}
      <PrimaryButton label={isSaving ? checkingMedia ? '正在核对…' : '正在保存…' : mediaIntent ? '核对保存结果' : '保存修改'} busy={isSaving} disabled={editingImage || mediaBusy || taxonomyLoading || Boolean(taxonomyError) || !original || title.trim().length < 4 || !body.trim()} onPress={() => { void save(); }} />
      <UnsavedChangesDialog visible={pendingAction !== null} description={mediaIntent ? '保存结果尚未确认。离开不会撤销服务器上可能已保存的修改，请先核对。' : undefined} onContinue={() => setPendingAction(null)} onDiscard={() => {
        if (!pendingAction) return;
        const action = pendingAction;
        setPendingAction(null);
        navigation.dispatch(action);
      }} />
    </EditScaffold>
  );
}

function EditScaffold({ children, footer, scrollToBody }: PropsWithChildren<{ footer?: ReactNode; scrollToBody?: number }>) {
  const theme = useTheme();
  const scroll = useRef<ScrollView>(null);
  useEffect(() => { if (scrollToBody !== undefined) scroll.current?.scrollTo({ y: scrollToBody, animated: false }); }, [scrollToBody]);
  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: theme.backgroundElement }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
          <MobileTopBar title="编辑内容" onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/profile'); }} />
          <ScrollView ref={scroll} onLayout={() => { if (scrollToBody !== undefined) scroll.current?.scrollTo({ y: scrollToBody, animated: false }); }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
          {footer}
        </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mentionDock: { paddingHorizontal: 18, paddingBottom: 8 },
  safeArea: { flex: 1 },
  content: { padding: 18, paddingBottom: 48, gap: 20 },
  bodyInput: { height: 220, padding: 12, fontSize: 16, lineHeight: 26, color: '#14233B', textAlignVertical: 'top', backgroundColor: 'transparent' },
  loginAction: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  coverAction: { minHeight: 44, justifyContent: 'center' },
});
