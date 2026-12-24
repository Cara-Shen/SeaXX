import { splitDisplayPlace } from '@/utils/post-place';
import { filteredContentMessage } from '@/utils/moderation';
import { Brand, byScheme, Night } from '@/constants/brand';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { uuid } from 'expo-modules-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useColorScheme, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { EventGroupEntry } from '@/components/event-group-entry';
import { EventLinks } from '@/components/event-links';
import { EventTicket } from '@/components/event-ticket';
import { ActionNotice, EmptyState, ErrorState, LoadingState } from '@/components/product-ui';
import { UserAvatar } from '@/components/user-avatar';
import { PostDetailMedia } from '@/components/post-detail-media';
import { PostViewCount } from '@/components/post-view-count';
import { PostReportPanel } from '@/components/post-report-panel';
import { ReportToast } from '@/components/report-toast';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { communityRepository, type PostComment } from '@/data/community-repository';
import { PostHashtags, PostText } from '@/components/post-text';
import { CommentExtraPanel, type CommentExtraMode } from '@/components/comment-extra-panel';
import { CommentThreadList } from '@/components/comment-thread-list';
import { ContentSharePanel, type ContentShare } from '@/components/content-share-panel';
import { useCommentEngagement } from '@/hooks/use-comment-engagement';
import { commentDiscussionRepository } from '@/data/comment-discussion-repository';
import { CommentReplyRejected, commentShareContent, createReplyIntent, type ReplyIntent } from '@/utils/comment-discussion';
import type { SearchResult } from '@/data/content-repository';
import { insertCommentText, mentionText, postQuote } from '@/utils/comment-extras';
import { SocialIcon } from '@/components/social-icon';
import { SOCIAL_UNAVAILABLE, socialRepository, type SocialState } from '@/data/social-repository';
import { missingPostLabels, postLabels, postTimeLabel } from '@/utils/post-presentation';
import { usePost } from '@/hooks/use-content';
import { useBottomBarInset } from '@/hooks/use-bottom-bar-inset';
import { POST_CONTROL_HEIGHT } from '@/utils/bottom-bar';
import { startFocusedRequest } from '@/utils/focused-request';
import { socialCountLabel } from '@/utils/profile-social';
import { useOwnedPostService } from '@/hooks/use-owned-post-service';
import { ownedPostLabels } from '@/utils/owned-posts';
import { appendConfirmedComment, createInteractionGate, prepareComment } from '@/utils/post-interactions';

export default function PostDetailScreen() {
  const { id, comment } = useLocalSearchParams<{ id: string; comment?: string }>();
  const { session } = useAuth();
  return <PostDetailContent key={`${id}:${session?.user.id ?? 'guest'}`} id={id} targetComment={comment} />;
}

function PostDetailContent({ id, targetComment }: { id: string; targetComment?: string }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const bottomInset = useBottomBarInset('post');
  const { data: post, isLoading, error, retry } = usePost(id);
  const { session, isConfigured } = useAuth();
  const postService = useOwnedPostService(post?.authorId === session?.user.id ? session?.user.id : undefined, id);
  const owned = postService.state?.manageable && postService.state.postId === id && post?.authorId === session?.user.id ? postService.state : null;
  const publicPost = owned ? owned.section === 'active' && owned.visibility === 'public' : Boolean(post && (!post.status || post.status === 'published'));
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [isEngagementLoading, setIsEngagementLoading] = useState(isConfigured);
  const [engagementReady, setEngagementReady] = useState(false);
  const [engagementError, setEngagementError] = useState<string | null>(null);
  const [engagementRevision, setEngagementRevision] = useState(0);
  const [isActionPending, setIsActionPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actions] = useState(createInteractionGate);
  const commentInteractions = useCommentEngagement(id, comments, session?.user.id);
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null);
  const [replyIntent] = useState(() => createReplyIntent(() => uuid.v4()));
  const [replyPending, setReplyPending] = useState(false);
  const [commentReports, setCommentReports] = useState<PostComment[]>([]);
  const [commentReportOpen, setCommentReportOpen] = useState<string | null>(null);
  const [shareContent, setShareContent] = useState<ContentShare | null>(null);
  useFocusEffect(useCallback(() => () => setShareContent(null), []));
  const [saveCount, setSaveCount] = useState<number | null>(null);
  const [saveCountPhase, setSaveCountPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [saveRevision, setSaveRevision] = useState(0);
  const [reportNotice, setReportNotice] = useState(0);

  useEffect(() => {
    actions.activate();
    return () => actions.deactivate();
  }, [actions]);

  useFocusEffect(useCallback(() => {
    void saveRevision; void engagementRevision;
    return startFocusedRequest(async () => { await actions.waitForIdle(); return socialRepository.saveCounts([id]); }, {
      onStart: () => { setSaveCount(null); setSaveCountPhase('loading'); },
      onData: counts => { setSaveCount(counts?.get(id) ?? null); setSaveCountPhase(counts?.has(id) ? 'ready' : 'missing'); },
      onError: () => { setSaveCount(null); setSaveCountPhase('error'); }, onSettled: () => {},
    });
  }, [actions, engagementRevision, id, saveRevision]));

  useFocusEffect(useCallback(() => {
    // Explicit Retry renews this focus subscription without resetting the draft.
    void engagementRevision;
    if (!isConfigured || !id) return;
    return startFocusedRequest(async () => {
      // Returning while a write is in flight must not read its pre-write state.
      await actions.waitForIdle();
      return Promise.all([
        communityRepository.listComments(id),
        session ? communityRepository.isPostSaved(session.user.id, id) : Promise.resolve(false),
      ]);
    }, {
      onStart: () => {
        setIsEngagementLoading(true);
        setEngagementReady(false);
        setEngagementError(null);
      },
      onData: ([nextComments, nextSaved]) => {
        setComments(nextComments);
        setIsSaved(nextSaved);
        setEngagementReady(true);
        setActionError(null);
      },
      onError: () => setEngagementError('评论或收藏加载失败，请重试后再操作。'),
      onSettled: () => setIsEngagementLoading(false),
    });
  }, [actions, engagementRevision, id, isConfigured, session]));

  const actionHandlers = {
    onStart: () => { setIsActionPending(true); setActionError(null); setActionMessage(null); },
    onError: (reason: unknown) => {
      setActionError(reason instanceof Error ? reason.message : '结果尚未确认，请重新加载后再试。');
      if (reason instanceof Error && reason.message === filteredContentMessage) return;
      setEngagementReady(false);
      setEngagementError('请重新加载，确认服务器上的评论与收藏状态。');
    },
    onSettled: () => setIsActionPending(false),
  };

  const deleteComment = async (comment: PostComment) => {
    if (!session || session.user.id !== comment.authorId || actions.busy || replyPending) return;
    await actions.run(() => commentDiscussionRepository.deleteOwn(comment.id), {
      ...actionHandlers,
      onSuccess: () => {
        setComments(current => current.flatMap(item => {
          if (item.id !== comment.id) return [item];
          if (!current.some(child => child.parentId === item.id)) return [];
          return [{ ...item, deleted: true, authorId: undefined, author: '原评论', body: '该评论已删除' }];
        }));
        if (replyTarget?.id === comment.id || replyTarget?.parentId === comment.id) setReplyTarget(null);
        setActionMessage('评论已删除');
        setEngagementRevision(value => value + 1);
      },
    });
  };

  const toggleSave = async () => {
    if (!session || !engagementReady || actions.busy) return;
    const desired = !isSaved;
    await actions.run(() => communityRepository.setPostSaved(session.user.id, id, desired), {
      ...actionHandlers,
      onSuccess: (saved) => { setIsSaved(saved); setSaveRevision(value => value + 1); },
    });
  };

  const addComment = async () => {
    if (!session || !engagementReady || actions.busy) return;
    if (replyTarget && (!commentInteractions.ready || !commentInteractions.available)) { setActionError(commentInteractions.unavailable); return; }
    let prepared: string;
    let captured: ReplyIntent | null = null;
    try {
      prepared = prepareComment(commentBody);
      if (replyTarget) captured = replyIntent.capture(prepared, replyTarget.id);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : '请检查评论内容。');
      return;
    }
    if (captured) setReplyPending(true);
    await actions.run(() => captured ? commentDiscussionRepository.reply(session.user.id, id, captured) : communityRepository.addComment(session.user.id, id, prepared), {
      ...actionHandlers,
      onError: reason => { actionHandlers.onError(reason); if (captured && reason instanceof CommentReplyRejected) { replyIntent.clear(); setReplyPending(false); } },
      onSuccess: (comment) => {
        setComments((current) => appendConfirmedComment(current, comment));
        setCommentBody('');
        setCommentSelection({ start: 0, end: 0 });
        setExtraMode(null);
        setReplyTarget(null); replyIntent.clear(); setReplyPending(false);
      },
    });
  };

  const replyTo = (comment: PostComment) => {
    if (!session) { router.push('/sign-in'); return; }
    if (actions.busy || replyPending) return;
    const available = commentInteractions.ready && commentInteractions.available && commentInteractions.states.has(comment.id);
    setReplyTarget(comment); setActionError(available ? null : commentInteractions.unavailable); setExtraMode(null); input.current?.focus();
  };
  const checkReply = async () => {
    if (!session || !replyIntent.pending || actions.busy) return;
    const captured = replyIntent.pending;
    await actions.run(() => commentDiscussionRepository.readReply(session.user.id, id, captured), {
      ...actionHandlers,
      onSuccess: result => {
        if (!result) { setActionMessage('暂未查到本次回复，可重试同一次发送。'); setEngagementRevision(value => value + 1); return; }
        setComments(current => appendConfirmedComment(current, result)); setCommentBody(''); setCommentSelection({ start: 0, end: 0 });
        replyIntent.clear(); setReplyPending(false); setReplyTarget(null); setEngagementRevision(value => value + 1);
      },
    });
  };

  const [social, setSocial] = useState<SocialState>({ available: false, liked: false, following: false, hidden: false });
  const [socialReady, setSocialReady] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [extraMode, setExtraMode] = useState<CommentExtraMode | null>(null);
  const [commentSelection, setCommentSelection] = useState({ start: 0, end: 0 });
  const input = useRef<TextInput>(null);
  const scroll = useRef<ScrollView>(null);
  const [commentsY, setCommentsY] = useState(0);
  const sectionRef = useRef<View>(null), targetRef = useRef<View>(null);
  const [highlight, setHighlight] = useState<string>();
  const target = comments.find(row => row.id === targetComment && !row.deleted);
  const unavailableTarget = Boolean(targetComment && (!target || commentInteractions.states.get(target.id)?.hidden ||
    (target.parentId && commentInteractions.states.get(target.parentId)?.hidden)));
  const jumpedComment = useRef<string | null>(null);
  useEffect(() => {
    if (!targetComment || commentsY <= 0 || isEngagementLoading || engagementError || !commentInteractions.ready ||
      jumpedComment.current === targetComment) return;
    let active = true;
    const jump = (offset?: number) => {
      if (!active) return;
      jumpedComment.current = targetComment;
      scroll.current?.scrollTo({ y: commentsY + Math.max(0, (offset ?? 0) - 24), animated: true });
      if (offset !== undefined) setHighlight(targetComment);
    };
    const frame = requestAnimationFrame(() => {
      if (unavailableTarget || !sectionRef.current || !targetRef.current) jump();
      else targetRef.current.measureLayout(sectionRef.current, (_, y) => jump(y), () => jump());
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [targetComment, commentsY, isEngagementLoading, engagementError, commentInteractions.ready, unavailableTarget]);
  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(undefined), 2500);
    return () => clearTimeout(timer);
  }, [highlight]);
  const [reportOpen, setReportOpen] = useState(false);

  useFocusEffect(useCallback(() => {
    void engagementRevision;
    if (!post?.authorId) return;
    return startFocusedRequest(async () => {
      await actions.waitForIdle();
      return socialRepository.read(id, post.authorId, session?.user.id);
    }, {
      onStart: () => setSocialReady(false),
      onData: (next) => { setSocial(next); setSocialReady(true); },
      onError: () => { setSocialReady(false); setActionError('互动状态加载失败，请点重试。'); },
      onSettled: () => {},
    });
  }, [actions, engagementRevision, id, post?.authorId, session?.user.id]));

  const changeSocial = async (kind: 'follow' | 'like' | 'hide') => {
    if (!session) { router.push('/sign-in'); return; }
    if (!socialReady || actions.busy) return;
    if (!social.available) { setActionError(SOCIAL_UNAVAILABLE); return; }
    const target = kind === 'follow' ? post?.authorId : id;
    if (!target) return;
    const desired = !(kind === 'follow' ? social.following : kind === 'like' ? social.liked : social.hidden);
    await actions.run(async () => {
      await socialRepository.set(kind, target, desired);
      return socialRepository.read(id, post?.authorId, session.user.id);
    }, {
      ...actionHandlers,
      onSuccess: (next) => {
        setSocial(next);
        setActionMessage(null);
      },
      onError: (reason) => { actionHandlers.onError(reason); setSocialReady(false); },
    });
  };
  const sharePost = () => {
    if (!post || !publicPost) return;
    input.current?.blur(); setExtraMode(null);
    setShareContent({ postId: id, title: post.title, message: `${post.title}\n\n${post.excerpt}\n\n在 SeaXX App 打开：seaxx://post/${id}` });
  };
  const shareComment = (comment: PostComment) => {
    if (!post) return;
    input.current?.blur(); setExtraMode(null); setShareContent(commentShareContent(comment, id, post.title));
  };

  const personAction = (personId: string | undefined, mode: string, name = post?.author) => {
    if (personId && session && session.user.id !== personId) router.push({ pathname: '/person-actions', params: { id: personId, mode, name } });
  };
  const ownsPost = Boolean(post && session?.user.id === post.authorId);
  const { body, city } = splitDisplayPlace(post ? (post.body ?? post.excerpt).replace(/\\n/g, '\n') : '', Boolean(post?.event));
  const writing = isComposing || Boolean(commentBody) || Boolean(extraMode) || Boolean(replyTarget);
  const replyUnavailable = Boolean(replyTarget && (!commentInteractions.ready || !commentInteractions.available || !commentInteractions.states.has(replyTarget.id)));
  const likeCount = social.likeCount ?? post?.likeCount;
  const socialDisabled = isActionPending || !social.available || (Boolean(session) && !socialReady);
  const commentsCount = isEngagementLoading ? '…' : String(comments.filter(item => !item.deleted).length);
  const jumpToComments = () => { scroll.current?.scrollTo({ y: commentsY, animated: true }); };
  const insertExtra = (result: SearchResult) => {
    if (actions.busy || replyPending) return;
    try {
      const addition = result.kind === 'profile' ? mentionText(result.title) : postQuote(result.id, result.title);
      const next = insertCommentText(commentBody, addition, commentSelection);
      setCommentSelection({ start: next.cursor, end: next.cursor });
      setCommentBody(next.text); setExtraMode(null); setActionError(null); input.current?.focus();
    } catch (reason) { setActionError(reason instanceof Error ? reason.message : '暂时无法添加。'); }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={post?.event && !publicPost ? ['top', 'bottom'] : ['top']} style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="返回" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} style={styles.iconButton}><SocialIcon name="back" size={23} /></Pressable>
          {post ? <Pressable accessibilityRole="link" accessibilityLabel={`查看${post.author}的主页`} disabled={!post.authorId} onPress={() => post.authorId && router.push({ pathname: '/person/[id]', params: { id: post.authorId } })} style={styles.topAuthor}>
            <UserAvatar profileId={post.authorId} size={34} /><ThemedText numberOfLines={1} style={styles.authorName}>{post.author}</ThemedText>
          </Pressable> : <View style={{ flex: 1 }} />}
          {!ownsPost && post?.authorId ? <Pressable accessibilityRole="button" accessibilityLabel={social.following ? '取消关注作者' : '关注作者'} accessibilityState={{ selected: social.following, disabled: socialDisabled }} disabled={socialDisabled} onPress={() => { void changeSocial('follow'); }} style={[styles.followButton, social.following && styles.followingButton, { opacity: socialDisabled ? 0.5 : 1 }]}><ThemedText style={[styles.followLabel, social.following && { color: night?.muted ?? '#87909D' }]}>{social.following ? '已关注' : '关注'}</ThemedText></Pressable> : null}
          {ownsPost && post && !post.event?.cancelled ? <Link href={{ pathname: '/post/[id]/manage', params: { id, ...(post.event ? { editOnly: 'event' } : postService.phase === 'missing' ? { editOnly: 'post' } : {}) } }} asChild><Pressable accessibilityRole="button" accessibilityLabel={post.event ? "管理活动" : "管理帖子"} style={styles.iconButton}><SocialIcon name="more" size={23} /></Pressable></Link> : null}
          {publicPost ? <Pressable accessibilityRole="button" accessibilityLabel="分享帖子" onPress={() => { void sharePost(); }} style={styles.iconButton}><SocialIcon name="share" size={23} /></Pressable> : null}
        </View>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {isLoading ? <LoadingState label="正在加载内容…" variant="detail" /> : null}
          {error ? <View style={styles.stateInset}><ErrorState message={error} onRetry={retry} /></View> : null}
          {!isLoading && !error && !post ? <View style={styles.stateInset}><EmptyState title="没有找到这篇内容" description="它可能尚未发布或已不再公开。" /></View> : null}
          {post ? <>
            {!publicPost && ownsPost ? <View style={styles.ownerNotice}><SocialIcon name="lock" size={18} color={night?.link ?? Brand.blueStrong} /><ThemedText style={styles.ownerNoticeLabel}>{postService.state?.section && postService.state.section !== 'active' ? `已移入${ownedPostLabels[postService.state.section]}` : '这篇内容未公开'} · 仅你可以查看</ThemedText></View> : null}
            <PostDetailMedia post={post} onOpen={() => input.current?.blur()} onRetry={retry} />
            <View style={styles.postContent}>
              {post.event ? <>
                <EventTicket event={post.event} title={post.title} />
                <ThemedText style={{ fontWeight: '700', marginTop: 6 }}>活动介绍</ThemedText>
              </> : <ThemedText style={styles.title}>{post.title}</ThemedText>}
              <PostText text={body} labels={postLabels(post)} style={styles.body} />
              {city ? <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}><SocialIcon name="location" color={night?.muted ?? "#71838A"} size={15} /><ThemedText type="small" themeColor="textSecondary">{city.label}</ThemedText></View> : null}
              <PostHashtags labels={missingPostLabels(post, body)} />
              {publicPost ? <PostViewCount key={`${post.id}:${session?.user.id ?? 'guest'}`} postId={post.id} accountId={session?.user.id} authorId={post.authorId} /> : null}
              <View style={styles.postMeta}>
                <ThemedText style={styles.publishTime}>{postTimeLabel(post.publishedAt, post.updatedAt, post.meta)}{post.authorRegion ? ` · ${post.authorRegion}` : ''}</ThemedText>
                {!ownsPost && isConfigured ? <Pressable accessibilityRole="button" accessibilityLabel={social.hidden ? '恢复这篇帖子到首页' : '不喜欢，隐藏这篇帖子'} disabled={socialDisabled} onPress={() => { void changeSocial('hide'); }} style={[styles.hideButton, { opacity: socialDisabled ? 0.5 : 1 }]}><SocialIcon name="hide" size={14} color={night?.muted ?? "#657080"} /><ThemedText style={styles.hideLabel}>{social.hidden ? '恢复' : '不喜欢'}</ThemedText></Pressable> : null}
                {!ownsPost && session && post.authorId && <Pressable accessibilityRole="button" accessibilityLabel="作者操作" style={[styles.hideButton, { minHeight: 44, minWidth: 44 }]} onPress={() => personAction(post.authorId, 'menu')}><ThemedText style={styles.hideLabel}>•••</ThemedText></Pressable>}
                {!ownsPost && isConfigured ? <Pressable accessibilityRole="button" accessibilityLabel="举报这篇帖子" style={styles.hideButton} onPress={() => { if (!session) { router.push('/sign-in'); return; } input.current?.blur(); setExtraMode(null); setReportOpen(true); }}><ThemedText style={styles.hideLabel}>举报</ThemedText></Pressable> : null}
              </View>
              {social.hidden ? <ThemedText style={styles.commentTime}>已从你的首页隐藏，可在这里恢复。</ThemedText> : null}
            </View>
            {publicPost ? <View ref={sectionRef} collapsable={false} onLayout={(event) => setCommentsY(event.nativeEvent.layout.y)} style={styles.commentsSection}>
              <ThemedText style={styles.commentsTitle}>共 {commentsCount} 条评论</ThemedText>
              <Pressable accessibilityRole="button" accessibilityLabel="写评论" onPress={() => session ? input.current?.focus() : router.push('/sign-in')} style={styles.commentPrompt}><UserAvatar profileId={session?.user.id} size={32} /><View style={styles.promptInput}><ThemedText style={styles.promptLabel}>留下你的想法吧</ThemedText></View></Pressable>
              {isEngagementLoading ? <LoadingState label="正在加载评论…" /> : null}
              {!isEngagementLoading && !engagementError && comments.length === 0 ? <ThemedText style={styles.noComments}>还没有评论，来聊第一句。</ThemedText> : null}
              {comments.length > 0 && commentInteractions.ready && !commentInteractions.available ? <ThemedText style={styles.commentTime}>{commentInteractions.unavailable}</ThemedText> : null}
              {unavailableTarget && !isEngagementLoading && !engagementError && <ThemedText style={styles.commentTime}>这条评论暂不可见</ThemedText>}
              <CommentThreadList onDelete={deleteComment} targetRef={targetRef} highlight={highlight} accountId={session?.user.id} onBlock={comment => personAction(comment.authorId, 'block', comment.author)} targetId={targetComment} comments={comments} postAuthorId={post.authorId} states={commentInteractions.states} pendingId={commentInteractions.pendingId}
                onMenuOpen={() => { input.current?.blur(); setExtraMode(null); }}
                ready={commentInteractions.ready && commentInteractions.available} canReply={!isActionPending && !replyPending}
                onReply={replyTo} onLike={comment => { void commentInteractions.set(comment.id, 'like'); }} onHide={comment => { void commentInteractions.set(comment.id, 'hide'); }}
                onSave={comment => { void commentInteractions.set(comment.id, 'save'); }} onShare={comment => { void shareComment(comment); }}
                onReport={comment => { if (!session) { router.push('/sign-in'); return; } input.current?.blur(); setExtraMode(null); setCommentReports(previous => previous.some(item => item.id === comment.id) ? previous : [...previous, comment]); setCommentReportOpen(comment.id); }} />
              {commentInteractions.error ? <ErrorState compact title="评论互动暂不可用" message={commentInteractions.error} onRetry={commentInteractions.retry} /> : null}
              {engagementError ? <ErrorState compact title="评论与收藏待核对" message={engagementError} onRetry={() => setEngagementRevision((value) => value + 1)} /> : null}
            </View> : null}
          </> : null}
        </ScrollView>
        {post?.event && !isComposing && !extraMode && !replyTarget ? <View style={styles.eventActions}>
          <EventGroupEntry eventId={post.event.id} />
          <EventLinks key={post.event.id} event={post.event} primary />
        </View> : null}
        {publicPost ? <View style={[styles.composerSafeArea, { paddingBottom: bottomInset }]}>
          {replyTarget ? <View style={styles.replyContext}><ThemedText numberOfLines={1} style={styles.replyLabel}>回复 {replyTarget.author}{replyPending ? ' · 待确认' : ''}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="取消回复对象" disabled={replyPending || isActionPending} onPress={() => { setReplyTarget(null); setActionError(null); }} style={styles.retryButton}><ThemedText style={styles.replyLabel}>×</ThemedText></Pressable></View> : null}
          <CommentExtraPanel mode={isActionPending || replyPending ? null : extraMode} error={actionError} onMode={setExtraMode} onSelect={insertExtra} onDismiss={() => input.current?.focus()} onClose={() => { setExtraMode(null); input.current?.focus(); }} />
          {isConfigured ? <View style={styles.composer}>
            {session ? <TextInput ref={input} accessibilityLabel="评论内容" editable={!isActionPending && !replyPending} value={commentBody} multiline selection={commentSelection} onSelectionChange={(event) => setCommentSelection(event.nativeEvent.selection)} onChangeText={setCommentBody} onFocus={() => setIsComposing(true)} onBlur={() => setIsComposing(false)} placeholder={replyTarget ? `回复 ${replyTarget.author}…` : '说点什么…'} placeholderTextColor={night?.muted ?? "#9299A3"} style={[styles.commentInput, !commentBody && styles.emptyCommentInput, { maxHeight: 100 }]} /> : <Link href="/sign-in" asChild><Pressable style={styles.guestInput}><SocialIcon name="edit" size={18} color={night?.muted ?? "#9299A3"} /><ThemedText style={styles.promptLabel}>说点什么…</ThemedText></Pressable></Link>}
            {writing && session ? <Pressable accessibilityLabel="发布评论" accessibilityRole="button" disabled={isActionPending || !engagementReady || replyUnavailable || !commentBody.trim()} onPress={() => { void addComment(); }} style={[styles.sendButton, { opacity: isActionPending || !engagementReady || replyUnavailable || !commentBody.trim() ? 0.35 : 1 }]}><ThemedText style={styles.sendLabel}>{replyPending && !isActionPending ? '重试回复' : '发送'}</ThemedText></Pressable> : <>
              <Pressable accessibilityRole="button" accessibilityLabel={social.liked ? '取消点赞' : '点赞'} accessibilityState={{ selected: social.liked, disabled: socialDisabled }} disabled={socialDisabled} onPress={() => { void changeSocial('like'); }} style={[styles.engagementAction, { opacity: socialDisabled ? 0.5 : 1 }]}><SocialIcon name={social.liked ? 'heartFilled' : 'heart'} size={25} color={social.liked ? night?.link ?? Brand.blueStrong : night?.ink ?? '#303640'} /><ThemedText style={styles.actionCount}>{likeCount ?? '赞'}</ThemedText></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={isSaved ? '取消收藏' : '收藏'} accessibilityHint={saveCount === null ? '收藏数量待确认' : `共 ${saveCount} 次收藏`} accessibilityState={{ selected: isSaved }} disabled={Boolean(session) && (isActionPending || !engagementReady)} onPress={() => session ? void toggleSave() : router.push('/sign-in')} style={styles.engagementAction}><SocialIcon name={isSaved ? 'starFilled' : 'star'} size={25} color={isSaved ? night?.link ?? Brand.blueStrong : night?.ink ?? '#303640'} /><ThemedText style={styles.actionCount}>{saveCount === null ? '—' : socialCountLabel(saveCount)}</ThemedText></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="查看评论" onPress={jumpToComments} style={styles.engagementAction}><SocialIcon name="comment" size={24} color={night?.ink ?? "#303640"} /><ThemedText style={styles.actionCount}>{commentsCount}</ThemedText></Pressable>
            </>}
          </View> : null}
          {replyPending ? <Pressable accessibilityRole="button" accessibilityLabel="核对回复结果" disabled={isActionPending} onPress={() => { void checkReply(); }} style={styles.retryButton}><ThemedText type="small" themeColor="primary">核对回复结果（不重复发送）</ThemedText></Pressable> : null}
          {writing && session ? <View style={styles.commentTools}>
            <Pressable accessibilityRole="button" accessibilityLabel="评论图片，稍后开放" accessibilityState={{ disabled: true }} disabled style={styles.commentTool}><SocialIcon name="image" size={23} color={night?.muted ?? "#ADB4BF"} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="添加用户名" disabled={isActionPending || replyPending} onPress={() => { setActionError(null); setExtraMode(extraMode === 'mention' ? null : 'mention'); }} style={styles.commentTool}><ThemedText style={{ fontSize: 23, color: night?.muted ?? '#657080' }}>@</ThemedText></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="更多评论内容" disabled={isActionPending || replyPending} onPress={() => { setActionError(null); setExtraMode(extraMode === 'more' ? null : 'more'); }} style={styles.commentTool}><SocialIcon name="plus" size={23} color={night?.muted ?? "#657080"} /></Pressable>
          </View> : null}
          {actionError || actionMessage ? <View style={styles.feedbackRow}><View style={{ flex: 1 }}><ActionNotice message={actionError ?? actionMessage!} tone={actionError ? engagementReady ? 'error' : 'uncertain' : 'info'} /></View>{actionError ? <Pressable accessibilityRole="button" accessibilityLabel="重试互动加载" onPress={() => setEngagementRevision((value) => value + 1)} style={styles.retryButton}><ThemedText type="small" themeColor="primary">核对</ThemedText></Pressable> : null}</View> : null}
          {saveCountPhase === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="重新加载收藏数量" onPress={() => setSaveRevision(value => value + 1)} style={styles.retryButton}><ThemedText type="small" themeColor="error">收藏数量加载失败，点击重试</ThemedText></Pressable> : null}
        </View> : null}
      </SafeAreaView>
      {post && session && !ownsPost ? <PostReportPanel key={`${id}:${session.user.id}`} visible={reportOpen} subject={post.title + ' · ' + post.author} postId={id} ownerId={session.user.id} onClose={() => setReportOpen(false)} onConfirmed={() => { setReportNotice(value => value + 1); personAction(post.authorId, 'reported'); retry(); }} /> : null}
      {post && session ? commentReports.map(comment => <PostReportPanel key={`comment-report:${comment.id}:${session.user.id}`} commentId={comment.id} subject={comment.author + " · " + comment.body} visible={commentReportOpen === comment.id} postId={id} ownerId={session.user.id} onClose={() => setCommentReportOpen(null)} onConfirmed={() => { setReportNotice(value => value + 1); setEngagementRevision(n => n + 1); personAction(comment.authorId, 'reported', comment.author); }} />) : null}
      <ContentSharePanel content={publicPost ? shareContent : null} onClose={() => setShareContent(null)} onError={setActionError} />
      {reportNotice ? <ReportToast key={reportNotice} /> : null}
    </KeyboardAvoidingView>
  );
}

const sheets = byScheme(night => StyleSheet.create({
  ownerNotice: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: night?.tint ?? Brand.blueSoft }, ownerNoticeLabel: { flex: 1, color: night?.link ?? Brand.blueStrong, fontSize: 13, lineHeight: 22 },
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' },
  safeArea: { flex: 1 },
  topBar: { height: 58, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#F0F1F3' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topAuthor: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  authorName: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '600', color: night?.ink ?? '#20252D' },
  followButton: { minWidth: 62, minHeight: 44, borderWidth: 1, borderColor: night?.border ?? '#8BB5F9', borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  followingButton: { borderColor: night?.border ?? '#E5E7EB' },
  followLabel: { fontSize: 13, lineHeight: 20, color: night?.link ?? Brand.blueStrong },
  eventActions: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 48 },
  scrollContent: { paddingBottom: 24, width: '100%', maxWidth: 650, alignSelf: 'center' },
  stateInset: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three },
  postContent: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8, gap: 12 },
  title: { fontSize: 21, lineHeight: 30, fontWeight: '700', color: night?.ink ?? '#20252D' },
  body: { fontSize: 16, lineHeight: 28, color: night?.ink ?? '#303640' },
  postMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4 },
  publishTime: { flex: 1, fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080' },
  hideButton: { minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 5 },
  hideLabel: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080' },
  commentsSection: { marginTop: 6, paddingHorizontal: 18, paddingTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: night?.border ?? '#EFF0F2' },
  commentsTitle: { fontSize: 15, lineHeight: 24, color: night?.ink ?? '#303640', marginBottom: 14 },
  commentPrompt: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 13, minHeight: 44 },
  promptInput: { flex: 1, height: 40, backgroundColor: night?.inset ?? '#F5F6F8', borderRadius: 20, justifyContent: 'center', paddingHorizontal: 14 },
  promptLabel: { fontSize: 13, lineHeight: 20, color: night?.muted ?? '#657080' },
  noComments: { fontSize: 13, lineHeight: 22, color: night?.muted ?? '#657080', paddingVertical: 16 },
  commentTime: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080', marginTop: 2 },
  composerSafeArea: { backgroundColor: night?.surface ?? '#FFFFFF', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: night?.border ?? '#EFF0F2' },
  composer: { minHeight: POST_CONTROL_HEIGHT, paddingHorizontal: 12, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentInput: { flex: 1, minWidth: 70, minHeight: 44, borderRadius: 22, backgroundColor: night?.inset ?? '#F5F6F8', paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, lineHeight: 20, textAlignVertical: 'top', includeFontPadding: false, color: night?.ink ?? '#303640' },
  // Empty multiline inputs otherwise inherit the browser's two-row height.
  // Once populated, keep native multiline sizing and the existing height cap.
  emptyCommentInput: { height: 44 },
  guestInput: { flex: 1, minWidth: 70, minHeight: 44, borderRadius: 22, backgroundColor: night?.inset ?? '#F5F6F8', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  engagementAction: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 1 },
  actionCount: { fontSize: 10, lineHeight: 14, color: night?.muted ?? '#657080' },
  sendButton: { minWidth: 52, minHeight: 44, borderRadius: 22, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' },
  sendLabel: { color: Brand.onBlue, fontSize: 13, fontWeight: '600' },
  commentTools: { flexDirection: 'row', gap: 9, paddingHorizontal: 9 },
  commentTool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  feedbackRow: { paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  retryButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  replyContext: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, backgroundColor: night?.inset ?? Brand.blueTint },
  replyLabel: { flex: 1, color: night?.link ?? Brand.blueStrong, fontSize: 12, lineHeight: 20 },
}));
