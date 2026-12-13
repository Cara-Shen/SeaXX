import { Brand } from '@/constants/brand';
import { Link, router, useLocalSearchParams, useNavigation } from 'expo-router';
import { usePreventRemove, type NavigationAction } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { ActionNotice, Chip, EmptyState, ErrorState, Field, LoadingState, PageHeader, PostCover, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { HashtagInput } from '@/components/hashtag-input';
import { PublishTools } from '@/components/publish-tools';
import { TagSuggestions } from '@/components/tag-suggestions';
import { insertSuggestedTag } from '@/utils/tag-recommendations';
import { bodyTagSource, changedBodyCursor, insertBodyTool, rebaseBodyReferences, serializeBodyReferences, type BodyReference } from '@/utils/body-references';
import { draftStorage } from '@/data/draft-storage';
import { newDraftId, type SavedDraft } from '@/utils/saved-drafts';
import { usePublishEntry } from '@/components/publish-entry';
import { Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { communityRepository, type TagOption } from '@/data/community-repository';
import { useTheme } from '@/hooks/use-theme';
import { useWebUnsavedWarning } from '@/hooks/use-web-unsaved-warning';
import { deviceEventTimezone, parseEventStart, prepareEventDetails } from '@/utils/event-discovery';
import { createSingleFlight, derivePublishTitle, emptyPublishDraft, hasPublishDraft, publishImages, MAX_POST_IMAGES, preparePublishText, type PublishDraft, type PublishMode } from '@/utils/publish-draft';
import { bodyTagLabels, prepareBodyTags } from '@/utils/body-tags';
import { PublicationUnconfirmedError, type PublicationReference } from '@/utils/publication-confirmation';
import { prepareCoverText } from '@/utils/cover-style';
import { TextCoverFlow, type TextCoverStep } from '@/components/text-cover-flow';
import { MentionSuggestions } from '@/components/mention-suggestions';
import { useMentionService } from '@/hooks/use-mention-service';
import { useOwnedPostService } from '@/hooks/use-owned-post-service';
import { PostVisibilityChoice } from '@/components/post-visibility-choice';
import { visibilityLabels } from '@/utils/owned-posts';
import { SocialIcon } from '@/components/social-icon';
import { activeMention, insertMention } from '@/utils/body-mentions';
import { EventTimePicker } from '@/components/event-time-picker';
import { PostMediaSelection } from '@/components/post-media-selection';
import type { EditablePostImage } from '@/data/image-edit';

export function PublishComposer({ mode }: { mode: PublishMode }) {
  const { session } = useAuth();
  const { entry, draft } = useLocalSearchParams<{ entry?: string; draft?: string }>();
  return <PublishWorkspace key={`${session?.user.id ?? 'guest'}:${mode}:${entry ?? draft ?? 'new'}`} mode={mode} entry={entry} draftId={draft} />;
}

function PublishWorkspace({ mode, entry, draftId }: { mode: PublishMode; entry?: string; draftId?: string }) {
  const theme = useTheme();
  const navigation = useNavigation();
  const { session, isLoading, isConfigured } = useAuth();
  const { openImages, intent, consume, mediaBusy, setBlocked } = usePublishEntry();
  const authorId = session?.user.id;
  const mentionService = useMentionService(authorId);
  const postService = useOwnedPostService(mode === 'post' ? authorId : undefined);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [visibilityOpen, setVisibilityOpen] = useState(false);
  const [mentionVisible, setMentionVisible] = useState(false);
  const formScroll = useRef<ScrollView>(null);
  const bodyLayout = useRef({ writing: 0, body: 0 });
  useEffect(() => {
    if (mentionVisible) formScroll.current?.scrollTo({ y: bodyLayout.current.writing + bodyLayout.current.body, animated: false });
  }, [mentionVisible]);
  const [focusedInput, setFocusedInput] = useState<'title' | 'body' | null>(null);
  const [imageEditorOpen, setImageEditorOpen] = useState(false);
  const [textEntry] = useState(() => mode === 'post' && !draftId && !(intent && String(intent.id) === entry && intent.image));
  const [coverStep, setCoverStep] = useState<TextCoverStep | 'details'>(() => textEntry ? 'writing' : 'details');
  const [returnToDetails, setReturnToDetails] = useState(false);
  type Draft = PublishDraft<EditablePostImage>;
  const [draft, setDraft] = useState<Draft>(() => ({
    ...emptyPublishDraft(), selectedImage: intent && String(intent.id) === entry && intent.mode === mode ? intent.image : null,
    selectedImages: intent && String(intent.id) === entry && intent.mode === mode ? intent.images ?? (intent.image ? [intent.image] : []) : [],
  }));
  const { title, body, coverStyle, coverText, startsAt, eventFormat, locationName, region, onlineUrl, registrationUrl, references = [], tagHints = [] } = draft;
  const selectedImages = publishImages(draft), selectedImage = selectedImages[0] ?? null;
  const setImages = (images: EditablePostImage[]) => setDraft(current => ({ ...current, selectedImages: images, selectedImage: images[0] ?? null }));
  const bodyInput = useRef<TextInput>(null);
  const bodySelection = useRef({ start: body.length, end: body.length });
  const [bodyCaret, setBodyCaret] = useState({ start: body.length, end: body.length });
  const tagCursor = bodyCaret.start;
  const setTagCursor = (cursor: number) => setBodyCaret({ start: cursor, end: cursor });
  const [requestedSelection, setRequestedSelection] = useState<{ start: number; end: number }>();
  const patchDraft = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => setDraft(current => ({ ...current, [key]: value }));
  const setTitle = (value: string) => patchDraft('title', value);
  const setBody = (value: string) => {
    const cursor = changedBodyCursor(body, value);
    bodySelection.current = { start: cursor, end: cursor };
    setTagCursor(cursor);
    setRequestedSelection(undefined);
    setDraft(current => ({ ...current, body: value, references: rebaseBodyReferences(current.body, value, current.references) }));
  };
  const setStartsAt = (value: string) => patchDraft('startsAt', value);
  const setEventFormat = (value: Draft['eventFormat']) => patchDraft('eventFormat', value);
  const setLocationName = (value: string) => patchDraft('locationName', value);
  const setRegion = (value: string) => patchDraft('region', value);
  const setOnlineUrl = (value: string) => patchDraft('onlineUrl', value);
  const setRegistrationUrl = (value: string) => patchDraft('registrationUrl', value);
  const [defaultTopicCode, setDefaultTopicCode] = useState('');
  const [tags, setTags] = useState<TagOption[]>([]);
  const [didValidateEvent, setDidValidateEvent] = useState(false);
  const [isPreparing, setIsPreparing] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [pendingAction, setPendingAction] = useState<NavigationAction | null>(null);
  const [pendingPublication, setPendingPublication] = useState<PublicationReference | null>(null);
  const [savedRecord, setSavedRecord] = useState<SavedDraft | null>(null);
  const [draftLoading, setDraftLoading] = useState(Boolean(draftId));
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftRevision, setDraftRevision] = useState(0);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const draftLock = useRef(false);
  const submission = useRef(createSingleFlight());
  const mounted = useRef(true);
  const locked = isSubmitting || isSavingDraft || draftLoading || Boolean(draftError) || mediaBusy || imageEditorOpen || Boolean(pendingPublication) || Boolean(savedRecord?.publication);
  // Legacy required storage field only; no visible topic or keyword classification.
  const topicCode = defaultTopicCode;
  const dirty = hasPublishDraft(draft, defaultTopicCode);
  useWebUnsavedWarning(!exiting && (dirty || isSubmitting || isSavingDraft));
  const backToCover = textEntry && !selectedImage && !pendingPublication && !savedRecord?.publication;
  usePreventRemove(!exiting && (dirty || isSubmitting || isSavingDraft || mediaBusy || backToCover || coverStep !== 'details'), ({ data }) => {
    if (submission.current.busy || draftLock.current || mediaBusy || imageEditorOpen) return;
    if (visibilityOpen) { setVisibilityOpen(false); return; }
    if (coverStep === 'style') setCoverStep('writing');
    else if (coverStep === 'writing' && returnToDetails) { setReturnToDetails(false); setCoverStep('details'); }
    else if (coverStep === 'details' && backToCover) setCoverStep('style');
    else if (dirty) setPendingAction(data.action);
    else { setPendingAction(data.action); setExiting(true); }
  });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setBlocked(isSubmitting || isSavingDraft || Boolean(pendingPublication) || imageEditorOpen || visibilityOpen); return () => setBlocked(false); }, [isSubmitting, isSavingDraft, pendingPublication, imageEditorOpen, visibilityOpen, setBlocked]);
  useEffect(() => {
    if (!intent || isLoading || String(intent.id) !== entry || intent.mode !== mode) return;
    consume(intent.id);
  }, [entry, intent, isLoading, session, consume, mode]);
  useEffect(() => {
    if (!draftId || !authorId) return;
    let active = true;
    draftStorage.get(authorId, draftId).then(record => {
      if (!active) return;
      if (record.mode !== mode) throw Error('草稿类型与编辑页不一致。');
      setSavedRecord(record); setDraft(record.form);
      if (mode === 'post' && !record.form.selectedImage && !record.publication && !record.form.body.trim()) setCoverStep('writing');
      bodySelection.current = { start: record.form.body.length, end: record.form.body.length };
      setTagCursor(record.form.body.length);
      if (record.publication?.reference) setPendingPublication(record.publication.reference);
      if (record.publication) setMessage('这份草稿的发布结果待核对，没有确认前不会再次发布。');
    }).catch(reason => { if (active) setDraftError(reason instanceof Error ? reason.message : '草稿读取失败，原草稿仍保留。'); })
      .finally(() => { if (active) setDraftLoading(false); });
    return () => { active = false; };
  }, [authorId, draftId, draftRevision, mode]);
  useEffect(() => {
    if (!exiting) return;
    if (publishedId) router.replace({ pathname: '/post/[id]', params: { id: publishedId } });
    else if (pendingAction) navigation.dispatch(pendingAction);
    else if (router.canGoBack()) router.back(); else router.replace('/');
  }, [exiting, publishedId, pendingAction, navigation]);
  const eventDetails = prepareEventDetails({ startsAt, format: eventFormat, locationName, region, onlineUrl, registrationUrl });
  const startPreview = parseEventStart(startsAt);
  const eventErrors = didValidateEvent ? eventDetails.errors : {};

  useEffect(() => {
    if (!isConfigured || !authorId) return;
    let active = true;
    Promise.all([communityRepository.listTopics(), communityRepository.listTags()])
      .then(([nextTopics, nextTags]) => {
        if (!active) return;
        setTags(nextTags);
        const defaultCode = nextTopics[0]?.code ?? '';
        setDefaultTopicCode(defaultCode);
        setDraft(current => ({ ...current, topicCode: current.topicCode || defaultCode }));
        if (!defaultCode) setOptionsError('发布配置暂不可用，请稍后重试。');
      })
      .catch(() => {
        if (active) setOptionsError('发布选项加载失败，已输入的内容仍保留。');
      })
      .finally(() => {
        if (active) setIsPreparing(false);
      });
    return () => { active = false; };
  }, [isConfigured, authorId, revision]);

  if (isLoading) return <Screen><LoadingState label="正在检查登录状态…" /></Screen>;

  if (!isConfigured) {
    return (
      <Screen>
        <PageHeader title="发布" />
        <EmptyState title="当前为本地浏览模式" description="配置 Supabase 开发环境后即可登录并发布真实内容。" />
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen>
        <PageHeader title="发布" />
        <EmptyState title="登录后即可参与" description="浏览社区不需要登录；发布、聊天和管理本人内容需要账户。" />
        <Link href="/sign-in" asChild><Pressable><ThemedText themeColor="primary" style={styles.centerAction}>登录或创建账户</ThemedText></Pressable></Link>
      </Screen>
    );
  }

  const saveDraft = async () => {
    if (draftLock.current || locked || !dirty) return;
    draftLock.current = true; setIsSavingDraft(true); setMessage(null);
    try {
      const record: SavedDraft = { version: 1, id: savedRecord?.id ?? newDraftId(), ownerId: session.user.id, mode,
        updatedAt: new Date().toISOString(), form: draft };
      await draftStorage.save(record);
      if (mounted.current) { setSavedRecord(record); setExiting(true); }
    } catch (reason) { if (mounted.current) setMessage(reason instanceof Error ? reason.message : '草稿保存失败，内容仍保留。'); }
    finally { draftLock.current = false; if (mounted.current) setIsSavingDraft(false); }
  };
  const published = async (postId: string) => {
    const reference: PublicationReference = { postId, ...(mode === 'post' && draft.visibility === 'only_me' ? { visibility: 'only_me' } : {}) };
    if (savedRecord) {
      try {
        await draftStorage.markPublication(session.user.id, savedRecord.id, { reference, published: true });
        await draftStorage.remove(session.user.id, savedRecord.id);
      } catch { if (mounted.current) { setPendingPublication(reference); setMessage('已发布，草稿清理未确认。请核对发布结果，不要重复发布。'); } return; }
    }
    if (!mounted.current) return;
    setDraft(emptyPublishDraft(defaultTopicCode));
    setPendingPublication(null); setPublishedId(postId); setExiting(true);
  };
  const publish = async () => {
    if (submission.current.busy || isSavingDraft || draftLoading || draftError || mediaBusy || imageEditorOpen || isPreparing || optionsError) return;
    setMessage(null);
    if (pendingPublication) {
      await submission.current.run(async () => {
        setIsSubmitting(true);
        try {
          if (!await communityRepository.isPublicationConfirmed(session.user.id, pendingPublication)) {
            throw new PublicationUnconfirmedError(pendingPublication);
          }
          if (!mounted.current) return;
          await published(pendingPublication.postId);
        } catch (reason) {
          if (mounted.current) setMessage(reason instanceof Error ? reason.message : '暂时无法核对发布结果。');
        } finally {
          if (mounted.current) setIsSubmitting(false);
        }
      });
      return;
    }
    if (savedRecord?.publication) return;
    if (mode === 'post' && draft.visibility === 'only_me' && postService.phase !== 'ready') return setMessage('帖子可见范围暂时无法确认，请重试；内容仍保留。');
    if (!(mode === 'post' && draft.visibility === 'only_me') && draft.mentionsRequested && references.some(ref => ref.kind === 'person') && mentionService.phase !== 'ready') return setMessage('@提醒服务暂时无法确认，请重试；内容仍保留。');
    let text: ReturnType<typeof preparePublishText>;
    let selection: ReturnType<typeof prepareBodyTags>;
    try { if (!selectedImage) prepareCoverText(coverText); } catch (reason) { return setMessage(reason instanceof Error ? reason.message : '请检查封面文案。'); }
    try { text = preparePublishText(title, body); text.body = serializeBodyReferences(body, references).trim(); } catch (reason) { return setMessage(reason instanceof Error ? reason.message : '请检查标题和正文。'); }
    try { selection = prepareBodyTags(bodyTagSource(body, references), tags, [], tagHints); } catch (reason) { return setMessage(reason instanceof Error ? reason.message : '请检查标签。'); }
    if (!topicCode) return setMessage('发布选项还在加载，请稍后再试。');

    if (mode === 'event') {
      setDidValidateEvent(true);
      if (!eventDetails.data) return setMessage('请检查标出的活动信息。');
    }

    await submission.current.run(async () => {
      setIsSubmitting(true);
      try {
        if (!selectedImage && prepareCoverText(coverText)) await communityRepository.ensureCoverTextSupport();
        if (!mounted.current) return;
        let imagesToPublish = selectedImages;
        if (savedRecord) {
          const held = await draftStorage.save({ ...savedRecord, form: draft, publication: {} });
          if (!mounted.current) return;
          setSavedRecord(held);
          setDraft(held.form);
          imagesToPublish = publishImages(held.form);
        }
        const postId = mode === 'event'
          ? await communityRepository.publishEvent(session.user.id, {
            topicCode,
            title: text.title,
            body: text.body,
            startsAt,
            format: eventFormat,
            locationName,
            region,
            onlineUrl,
            registrationUrl,
            images: imagesToPublish,
            coverStyle: selectedImage ? undefined : coverStyle,
            coverText: selectedImage ? undefined : prepareCoverText(coverText),
            mentionsEnabled: mentionService.phase === 'ready',
            ...selection,
          })
          : await communityRepository.publishPost(session.user.id, {
            contentType: 'experience',
            visibility: draft.visibility ?? 'public',
            managementEnabled: postService.phase === 'ready',
            topicCode,
            title: text.title,
            body: text.body,
            ...selection,
            images: imagesToPublish,
            coverStyle: selectedImage ? undefined : coverStyle,
            coverText: selectedImage ? undefined : prepareCoverText(coverText),
            mentionsEnabled: mentionService.phase === 'ready',
          });
        if (!mounted.current) return;
        await published(postId);
      } catch (reason) {
        if (mounted.current) {
          if (reason instanceof PublicationUnconfirmedError) {
            setPendingPublication(reason.reference);
            if (savedRecord) {
              const held = { ...savedRecord, form: draft, publication: { reference: reason.reference } };
              setSavedRecord(held);
              try { await draftStorage.markPublication(session.user.id, savedRecord.id, { reference: reason.reference }); } catch { /* durable pre-submit hold prevents resend */ }
            }
          }
          setMessage(reason instanceof Error ? reason.message : '发布失败，请稍后再试。');
        }
      } finally {
        if (mounted.current) setIsSubmitting(false);
      }
    });
  };

  const canSubmit = Boolean(!isPreparing && !isSubmitting && !isSavingDraft && !draftLoading && !draftError && !mediaBusy && !imageEditorOpen && !optionsError && (pendingPublication || (!savedRecord?.publication && Array.from(body.trim()).length >= 4 && topicCode)));
  const exitComposer = () => { if (router.canGoBack()) router.back(); else if (dirty) setPendingAction({ type: 'REPLACE', payload: { name: '(tabs)' } }); else router.replace('/'); };
  const editCover = () => { Keyboard.dismiss(); setReturnToDetails(true); setCoverStep('writing'); };

  return (
    <KeyboardAvoidingView style={[styles.root, coverStep === 'writing' && styles.coverWritingRoot]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.root, coverStep === 'writing' && styles.coverWritingRoot]}>
      {coverStep === 'details' ? <>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="返回" disabled={isSubmitting || isSavingDraft || mediaBusy} style={styles.backAction} onPress={() => { if (backToCover) setCoverStep('style'); else exitComposer(); }}><ThemedText style={{ fontSize: 28 }}>‹</ThemedText></Pressable>
        <View style={styles.titleLockup}><View style={styles.titleAccent} /><ThemedText style={styles.pageTitle}>{mode === 'event' ? '发活动' : '发动态'}</ThemedText></View>
        <Pressable accessibilityRole="button" accessibilityLabel="存草稿" disabled={locked || !dirty} onPress={() => { void saveDraft(); }} style={styles.draftAction}><ThemedText style={{ fontSize: 13, color: locked || !dirty ? '#A0A7B1' : '#657080' }}>{isSavingDraft ? '保存中…' : '存草稿'}</ThemedText></Pressable>

      </View>
      {message ? <View style={styles.formNotice}><ActionNotice message={message} tone={pendingPublication ? 'uncertain' : 'error'} /></View> : null}
      <ScrollView ref={formScroll} onLayout={() => { if (mentionVisible) formScroll.current?.scrollTo({ y: bodyLayout.current.writing + bodyLayout.current.body, animated: false }); }} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
      {draftLoading ? <LoadingState label="正在读取本机草稿…" /> : null}
      {draftError ? <ErrorState message={draftError} onRetry={() => { setDraftLoading(true); setDraftError(null); setDraftRevision(value => value + 1); }} /> : null}
      {savedRecord?.publication && !pendingPublication ? <Link href="/profile" asChild><Pressable style={styles.mediaAction}><ThemedText themeColor="primary">先查看我的发布，勿重复提交</ThemedText></Pressable></Link> : null}
      <PostMediaSelection addLabel={mode === 'event' ? '添加活动海报' : '添加图片'} images={selectedImages} disabled={locked} onBusyChange={setImageEditorOpen} onChange={setImages} onAdd={() => openImages(images => {
        if (mounted.current) setImages([...selectedImages, ...images].slice(0, MAX_POST_IMAGES));
      }, MAX_POST_IMAGES - selectedImages.length)} />
      {!selectedImage ? <Pressable accessibilityRole="button" accessibilityLabel="编辑文字封面" disabled={locked} style={styles.mediaAction} onPress={editCover}>{title.trim() || body.trim() || coverText?.trim() ? <PostCover title={title.trim() || derivePublishTitle(body)} coverText={coverText} coverStyle={coverStyle} thumbnail style={styles.mediaThumbnail} /> : null}<ThemedText themeColor="primary" type="small">编辑封面</ThemedText></Pressable> : null}

      <View style={styles.writingArea} onLayout={event => { bodyLayout.current.writing = event.nativeEvent.layout.y; }}>
      <TextInput
        accessibilityLabel={mode === 'event' ? '活动名称' : '标题（可选）'}
        placeholder={mode === 'event' ? '活动名称' : '添加标题（可选）'}
        placeholderTextColor="#8993A3"
        selectionColor={theme.primaryStrong}
        style={[styles.titleInput, { color: theme.text }]}
        onFocus={() => setFocusedInput('title')}
        onBlur={() => setFocusedInput(null)}
        value={title}
        editable={!locked}
        onChangeText={setTitle}
        maxLength={160}
      />
      <View style={[styles.writingDivider, focusedInput === 'title' && { backgroundColor: theme.primary }]} />
      <View onLayout={event => { bodyLayout.current.body = event.nativeEvent.layout.y; }}><HashtagInput
        inputRef={bodyInput}
        references={references}
        selection={requestedSelection}
        onSelectionChange={event => { bodySelection.current = event.nativeEvent.selection; setBodyCaret(bodySelection.current); if (requestedSelection && (requestedSelection.start !== bodySelection.current.start || requestedSelection.end !== bodySelection.current.end)) setRequestedSelection(undefined); }}
        accessibilityLabel={mode === 'event' ? '活动介绍' : '正文'}
        knownLabels={[...tags.map(tag => tag.label), ...tagHints]}
        placeholder={mode === 'event' ? '介绍活动，用 #标签 标记…' : '写下想分享的内容，用 #标签 标记…'}
        placeholderTextColor="#8993A3"
        selectionColor={theme.primaryStrong}
        style={[styles.bodyInput, { color: theme.text, borderBottomColor: focusedInput === 'body' ? theme.primary : 'transparent' }]}
        onFocus={() => setFocusedInput('body')}
        onBlur={() => setFocusedInput(null)}
        value={body}
        editable={!locked}
        onChangeText={setBody}
        multiline
        maxLength={30000}
      /></View>
      </View>
      {draft.mentionsRequested && references.some(ref => ref.kind === 'person') && ['error', 'missing'].includes(mentionService.phase) ? <ErrorState compact message="@提醒服务暂时无法确认，正文仍保留。" onRetry={mentionService.retry} /> : null}
      <TagSuggestions title={title} body={body} references={references} tags={tags} cursor={tagCursor} disabled={locked || isPreparing || Boolean(optionsError) || Boolean(activeMention(body, references, bodyCaret))} onChoose={tag => {
        if (locked || isPreparing || optionsError) return;
        try {
          const knownLabels = [...tags.map(tag => tag.label), ...tagHints];
          const result = insertSuggestedTag(body, references, tag.label, bodySelection.current, knownLabels);
          if (!tags.some(value => value.id === tag.id)) setTags(current => [...current, { id: tag.id, label: tag.label, slug: tag.slug ?? '' }]);
          setDraft(current => ({ ...current, body: result.text, references: result.references, tagHints: bodyTagLabels(bodyTagSource(result.text, result.references), [...knownLabels, tag.label]) }));
          bodySelection.current = { start: result.cursor, end: result.cursor }; setRequestedSelection(bodySelection.current); setTagCursor(result.cursor); setMessage(null);
          bodyInput.current?.focus();
        } catch (reason) { setMessage(reason instanceof Error ? reason.message : '标签未加入，正文仍保留。'); }
      }} />
      <PublishTools disabled={locked} onMention={mentionService.phase === 'ready' ? () => {
        if (locked) return;
        try {
          if (!activeMention(body, references, bodySelection.current)) {
            const result = insertBodyTool(body, references, '@', bodySelection.current);
            setDraft(current => ({ ...current, body: result.text, references: result.references }));
            bodySelection.current = { start: result.cursor, end: result.cursor }; setRequestedSelection(bodySelection.current); setTagCursor(result.cursor);
          }
          bodyInput.current?.focus();
        } catch (reason) { setMessage(reason instanceof Error ? reason.message : '未能插入@，正文仍保留。'); }
      } : undefined} onRefocus={() => { setTimeout(() => { if (mounted.current) bodyInput.current?.focus(); }, 0); }} onInsert={(addition, target?: { kind: BodyReference['kind']; id: string; name: string }) => {
        if (locked) return;
        try {
          const result = insertBodyTool(body, references, addition, bodySelection.current, target);
          setDraft(current => ({ ...current, body: result.text, references: result.references }));
          bodySelection.current = { start: result.cursor, end: result.cursor }; setRequestedSelection(bodySelection.current); setTagCursor(result.cursor); setMessage(null);
        } catch (reason) { setMessage(reason instanceof Error ? reason.message : '无法插入内容，正文仍保留。'); }
      }} />

      {mode === 'event' ? (
        <View style={styles.eventFields}>
          <View style={styles.timeFields}>
            <Field appearance="quiet" label="开始时间" placeholder="2026-11-12 18:30" value={startsAt} editable={!locked} onChangeText={(value) => { setStartsAt(value); setMessage(null); }} autoCapitalize="none" autoCorrect={false} error={eventErrors.startsAt} />
            <Pressable accessibilityRole="button" accessibilityLabel="从日历选择活动时间" disabled={locked} onPress={() => { Keyboard.dismiss(); setTimePickerOpen(true); }} style={styles.mediaAction}><SocialIcon name="calendar" size={18} color={Brand.blueStrong} /><ThemedText themeColor="primary">选择日期与时间</ThemedText></Pressable>
            <ThemedText type="small" themeColor="textSecondary">按当前设备时区：{deviceEventTimezone() || '无法识别'}</ThemedText>
            {startPreview.data ? <ThemedText type="small" themeColor="primary">{startsAt.trim().slice(0, 16).replace('T', ' ')} · {startPreview.data.offsetLabel}</ThemedText> : null}
          </View>
          <ThemedText type="smallBold">活动形式</ThemedText>
          <View style={styles.chips}>
            <Chip disabled={locked} selected={eventFormat === 'in_person'} onPress={() => setEventFormat('in_person')}>线下</Chip>
            <Chip disabled={locked} selected={eventFormat === 'online'} onPress={() => setEventFormat('online')}>线上</Chip>
            <Chip disabled={locked} selected={eventFormat === 'hybrid'} onPress={() => setEventFormat('hybrid')}>线上＋线下</Chip>
          </View>
          <Field appearance="quiet" label={eventFormat === 'online' ? '平台或会议室（可选）' : '活动地点'} editable={!locked} placeholder={eventFormat === 'online' ? '例如：Zoom' : '例如：Arts District, Los Angeles'} value={locationName} onChangeText={(value) => { setLocationName(value); setMessage(null); }} error={eventErrors.locationName} />
          <Field appearance="quiet" label="城市（可选）" placeholder="例如：Los Angeles, CA" value={region} editable={!locked} onChangeText={setRegion} />
          {eventFormat !== 'in_person' ? <Field appearance="quiet" label="线上参与链接（可选）" editable={!locked} placeholder="https://…" value={onlineUrl} onChangeText={(value) => { setOnlineUrl(value); setMessage(null); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" error={eventErrors.onlineUrl} /> : null}
          <Field appearance="quiet" label="报名链接（可选）" editable={!locked} placeholder="https://…" value={registrationUrl} onChangeText={(value) => { setRegistrationUrl(value); setMessage(null); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" error={eventErrors.registrationUrl} />
        </View>
      ) : null}

      {optionsError ? <ErrorState message={optionsError} onRetry={() => { setIsPreparing(true); setOptionsError(null); setRevision((value) => value + 1); }} /> : null}
      {mode === 'post' && (postService.phase === 'ready' || draft.visibility === 'only_me') ? <>
        <Pressable accessibilityRole="button" accessibilityLabel="选择帖子可见范围" disabled={locked} onPress={() => { Keyboard.dismiss(); setVisibilityOpen(true); }} style={styles.visibilityRow}><View style={styles.visibilityLabel}><SocialIcon name={draft.visibility === 'only_me' ? 'lock' : 'eye'} size={18} color={Brand.blueStrong} /><ThemedText style={styles.visibilityText}>{visibilityLabels[draft.visibility ?? 'public']}</ThemedText></View><ThemedText style={styles.visibilityArrow}>›</ThemedText></Pressable>
        {draft.visibility === 'only_me' && ['missing', 'error'].includes(postService.phase) ? <ErrorState compact message="可见范围服务暂不可用，输入仍保留。" onRetry={postService.retry} /> : null}
      </> : null}
      </ScrollView>
      <View style={mentionVisible ? styles.mentionDock : undefined}>
      <MentionSuggestions notify={!(mode === 'post' && draft.visibility === 'only_me')} body={body} references={references} selection={bodyCaret} service={mentionService} disabled={locked} onVisibilityChange={setMentionVisible} onChoose={(person, token) => {
        if (locked || mentionService.phase !== 'ready') return;
        try {
          const result = insertMention(body, references, bodySelection.current, token, person);
          if (!result) return;
          setDraft(current => ({ ...current, body: result.text, references: result.references, mentionsRequested: true }));
          bodySelection.current = { start: result.cursor, end: result.cursor }; setRequestedSelection(bodySelection.current); setTagCursor(result.cursor); setMessage(null); bodyInput.current?.focus();
        } catch (reason) { setMessage(reason instanceof Error ? reason.message : '未能关联用户，正文仍保留。'); }
      }} />
      </View>
      {!mentionVisible ? <>
      <View style={styles.publishFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSubmit, busy: isSubmitting }}
          disabled={!canSubmit}
          onPress={() => { void publish(); }}
          style={({ pressed }) => [styles.publishAction, { backgroundColor: canSubmit ? theme.primary : Brand.blueSoft, opacity: pressed ? 0.75 : 1 }]}>
          <ThemedText style={[styles.publishLabel, { color: canSubmit ? Brand.onBlue : '#60779D' }]}>{isSubmitting ? pendingPublication ? '正在核对…' : '正在发布…' : pendingPublication ? '核对发布结果' : mode === 'event' ? '发布活动' : '发布动态'}</ThemedText>
        </Pressable>
      </View>
      </> : null}
      </> : <>
        {message ? <View style={styles.formNotice}><ActionNotice message={message} /></View> : null}
        <TextCoverFlow step={coverStep} title={title.trim() || derivePublishTitle(body)} coverText={coverText} coverStyle={coverStyle} disabled={locked}
          onTextChange={value => { patchDraft('coverText', value); setMessage(null); }} onStyleChange={value => patchDraft('coverStyle', value)}
          onBack={() => { Keyboard.dismiss(); if (coverStep === 'style') setCoverStep('writing'); else if (returnToDetails) { setReturnToDetails(false); setCoverStep('details'); } else exitComposer(); }}
          onNext={() => { try { prepareCoverText(coverText); setMessage(null); if (coverStep === 'style') setReturnToDetails(false); setCoverStep(coverStep === 'writing' ? 'style' : 'details'); } catch (reason) { setMessage(reason instanceof Error ? reason.message : '请检查封面文案。'); } }} />
      </>}
      {timePickerOpen ? <EventTimePicker value={startsAt} onClose={() => setTimePickerOpen(false)} onChange={value => { setStartsAt(value); setMessage(null); }} /> : null}
      <Modal visible={visibilityOpen} transparent animationType="slide" onRequestClose={() => setVisibilityOpen(false)}>
        <SafeAreaProvider><SafeAreaView style={styles.visibilityBackdrop} edges={['bottom']}><View style={styles.visibilityPanel} accessibilityViewIsModal>
          <PostVisibilityChoice value={draft.visibility ?? 'public'} onChange={value => { patchDraft('visibility', value); setVisibilityOpen(false); }} />
          <Pressable accessibilityRole="button" onPress={() => setVisibilityOpen(false)} style={styles.exitAction}><ThemedText themeColor="textSecondary">取消</ThemedText></Pressable>
        </View></SafeAreaView></SafeAreaProvider>
      </Modal>

      <Modal visible={pendingAction !== null} transparent animationType="fade" onRequestClose={() => setPendingAction(null)}>
        <SafeAreaProvider><SafeAreaView style={styles.previewBackdrop}><View style={styles.exitPanel} accessibilityViewIsModal>
          <ThemedText type="smallBold">要保留这次内容吗？</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">仅“存草稿”会保留到本机草稿箱。未保存的内容离开后不再出现。</ThemedText>
          <Pressable accessibilityRole="button" disabled={locked} onPress={() => { void saveDraft(); }} style={styles.exitAction}><ThemedText themeColor="primary">存草稿并离开</ThemedText></Pressable>
          <Pressable accessibilityRole="button" disabled={isSubmitting || isSavingDraft} onPress={() => setExiting(true)} style={styles.exitAction}><ThemedText>不保存并离开</ThemedText></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setPendingAction(null)} style={styles.exitAction}><ThemedText themeColor="textSecondary">继续编辑</ThemedText></Pressable>
        </View></SafeAreaView></SafeAreaProvider>
      </Modal>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  visibilityRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E7EEF0' }, visibilityLabel: { flexDirection: 'row', alignItems: 'center', gap: 10 }, visibilityText: { fontSize: 14, color: '#647B82' }, visibilityArrow: { fontSize: 24, color: '#A0B2B8' }, visibilityBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,42,49,0.28)' }, visibilityPanel: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, gap: 12 },
  backAction: { width: 44, minHeight: 44, justifyContent: 'center', paddingLeft: 4 },
  draftAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, marginLeft: 'auto', borderRadius: 22, borderWidth: 1, borderColor: '#E6EDEF' },
  exitPanel: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', padding: 24, borderRadius: 20, gap: 12 },
  exitAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  coverWritingRoot: { backgroundColor: Brand.blueSoft },
  topBar: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', minHeight: 60, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  titleLockup: { justifyContent: 'center', flexShrink: 0 },
  titleAccent: { position: 'absolute', height: 7, width: 28, borderRadius: 4, backgroundColor: Brand.yellow, bottom: 0, left: 0 },
  pageTitle: { fontSize: 18, lineHeight: 26, fontWeight: '700', color: '#14233B' },
  mentionDock: { paddingHorizontal: 20, paddingBottom: 8 },
  publishFooter: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, backgroundColor: '#FFFFFF' },
  publishAction: { minHeight: 52, paddingHorizontal: 20, borderRadius: 26, justifyContent: 'center', alignItems: 'center' },
  publishLabel: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  formNotice: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 10 },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28, gap: 16 },
  writingArea: { gap: 12 },
  mediaThumbnail: { width: 76, flexShrink: 0, borderRadius: 16 },
  mediaAction: { minWidth: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 12 },
  titleInput: { minHeight: 50, paddingVertical: 10, paddingHorizontal: 0, fontFamily: Fonts.sans, fontSize: 20, lineHeight: 30, textAlignVertical: 'center', fontWeight: '600', backgroundColor: 'transparent', outlineWidth: 0 },
  writingDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#E5ECF6' },
  bodyInput: { height: 208, paddingHorizontal: 0, paddingVertical: 3, fontFamily: Fonts.sans, fontSize: 16, lineHeight: 28, textAlignVertical: 'top', backgroundColor: 'transparent', borderBottomWidth: 1, outlineWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  eventFields: { gap: 16 },
  timeFields: { gap: 7 },
  centerAction: { textAlign: 'center' },
  previewBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(20,35,59,0.3)' },
});
