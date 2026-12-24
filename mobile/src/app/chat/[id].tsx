import { useVisibleRefresh } from '@/hooks/use-visible-refresh';
import { cancelTextRetry, pendingText, readDraft, reconcileDraft, sendDraft, subscribeDrafts, writeDraft } from '@/utils/chat-drafts';
import { DirectMessageActions } from '@/components/direct-message-actions';
import { DirectRecipientPicker } from '@/components/direct-recipient-picker';
import { Brand, byScheme, Night } from '@/constants/brand';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useColorScheme, AppState, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewToken } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { ActionNotice, EmptyState, ErrorState, MobileTopBar, LoadingState, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { messagingRepository, newMessageToken, MessageRejectedError } from '@/data/messaging-repository';
import { useTheme } from '@/hooks/use-theme';
import { useBottomBarInset } from '@/hooks/use-bottom-bar-inset';
import { createDeliveryIntent, createRefreshQueue, mergeDirectMessages, prepareReport, type DirectMessage, type DirectThread } from '@/utils/direct-messaging';
import { createInteractionGate } from '@/utils/post-interactions';
import { SocialIcon } from '@/components/social-icon';
import { UserAvatar } from '@/components/user-avatar';
import { PersonFollowButton } from '@/components/person-follow-button';
import { PostSharePicker } from '@/components/post-share-picker';
import { ChatMessageContent, readSharedPost } from '@/components/chat-message-content';
import { chatMediaRepository, validateChatImage } from '@/data/chat-media-repository';
import { displayRole } from '@/utils/profile-role';
import { parseChatContent, sharedPostBody, chatPreview } from '@/utils/chat-content';
import { startFocusedRequest } from '@/utils/focused-request';
import type { AvatarSelection } from '@/utils/profile-avatar';
import { visibleConversationMessages } from '@/utils/conversation-inbox';
import { conversationRepository } from '@/data/conversation-repository';

export default function ChatScreen() {
  const params = useLocalSearchParams<{ id?: string; peer?: string }>();
  const { session, isLoading } = useAuth();
  const id = typeof params.id === 'string' ? params.id : '';
  const peer = typeof params.peer === 'string' ? params.peer : undefined;
  return <ChatContent key={`${session?.user.id ?? 'guest'}:${id}:${peer ?? ''}`} id={id} peer={peer} ownerId={session?.user.id ?? null} authLoading={isLoading} />;
}
function ChatContent({ id, peer, ownerId, authLoading }: { id: string; peer?: string; ownerId: string | null; authLoading: boolean }) {
  'use no memo'; // Preserve retry-only invalidation through the external focus hook.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const theme = useTheme();
  const bottomInset = useBottomBarInset();
  const [thread, setThread] = useState<DirectThread | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const messagesRef = useRef(messages);
  const clearedSeq = useRef('0');
  const draftPeer = thread?.peer_id;
  const draft = useSyncExternalStore(subscribeDrafts, () => readDraft(ownerId, draftPeer), () => '');
  const setDraft = useCallback((text: string) => writeDraft(ownerId, draftPeer, text), [ownerId, draftPeer]);
  const [loading, setLoading] = useState(Boolean(ownerId));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [actionBusy, setBusy] = useState(false), [sending, setSending] = useState(false);
  const [pendingMedia, setPendingMedia] = useState(false);
  const textAttempt = useSyncExternalStore(subscribeDrafts, () => pendingText(ownerId, draftPeer), () => undefined);
  const busy = actionBusy || Boolean(textAttempt?.flight);
  const pendingSend = pendingMedia || Boolean(textAttempt);
  const [hasOlder, setHasOlder] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [menu, setMenu] = useState<'closed' | 'actions' | 'block' | 'report' | 'discard' | 'add' | 'posts'>('closed');
  const photoQueue = useRef<AvatarSelection[]>([]);
  const hiddenIds = useRef(new Set<string>());
  const [actionsEnabled, setActionsEnabled] = useState(false);
  const [postPickerOpen, setPostPickerOpen] = useState(false);
  const input = useRef<TextInput>(null);
  const [localQuote, setQuoteId] = useState<string | null>(null);
  const quoteId = textAttempt ? textAttempt.quoteId : localQuote;
  const [forwardSource, setForwardSource] = useState<DirectMessage | null>(null);
  const [chosenMessage, setChosenMessage] = useState<DirectMessage | null>(null);
  const [photo, setPhoto] = useState<AvatarSelection | null>(null);
  const [attachment, setAttachment] = useState<{ body: string; title: string } | null>(null);
  const candidate = useRef<Awaited<ReturnType<typeof chatMediaRepository.prepare>> | null>(null);
  const [selecting, setSelecting] = useState(false);
  const picking = useRef(false);
  const pickerAfterDismiss = useRef<(() => void) | null>(null);
  const [relationship, setRelationship] = useState<{ following: boolean; followed_by: boolean } | null>(null);
  const [relationshipFailed, setRelationshipFailed] = useState(false);
  const [relationRevision, setRelationRevision] = useState(0);
  const [reportReason, setReportReason] = useState('');
  const [reportedMessage, setReportedMessage] = useState<string | null>(null);
  const reportIntent = useRef<{ token: string; reason: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const [actions] = useState(createInteractionGate);
  const [delivery] = useState(() => createDeliveryIntent(newMessageToken));
  const focused = useRef(false);
  const historyLoaded = useRef(false);
  const acknowledged = useRef('0');
  const [readError, setReadError] = useState(false);
  const visibleSeen = useRef<DirectMessage | null>(null);
  const activeScope = useRef(true);
  useVisibleRefresh(useCallback(() => {
    if (menu === 'actions') setRelationRevision(n => n + 1);
  }, [menu]));
  const controlsEnabled = typeof thread?.cleared_seq === 'string';
  useFocusEffect(useCallback(() => {
    if (!ownerId || !controlsEnabled) return;
    return conversationRepository.subscribe(ownerId, () => setRevision(value => value + 1));
  }, [ownerId, controlsEnabled]));

  useFocusEffect(useCallback(() => {
    void relationRevision;
    if (menu !== 'actions' || !thread?.can_send || thread.peer_deleted || !ownerId) return;
    return startFocusedRequest(() => messagingRepository.relationship(thread.peer_id), { onStart: () => { setRelationshipFailed(false); }, onData: setRelationship, onError: () => { setRelationship(null); setRelationshipFailed(true); }, onSettled: () => {} });
  }, [menu, thread, ownerId, relationRevision]));

  const confirmMedia = useCallback((message: DirectMessage, account: string) => {
    const sent = delivery.pending;
    if (!delivery.confirm(message, account)) return false;
    if (sent && candidate.current?.body === sent.body && photoQueue.current.length) photoQueue.current.shift();
    setPhoto(photoQueue.current[0] ?? null); setAttachment(null); candidate.current = null; setPendingMedia(false);
    return true;
  }, [delivery]);

  useEffect(() => {
    activeScope.current = true; actions.activate();
    return () => { activeScope.current = false; actions.deactivate(); };
  }, [actions]);

  const updateMessages = useCallback((incoming: DirectMessage[]) => {
    const merged = visibleConversationMessages(mergeDirectMessages(messagesRef.current, incoming).filter(message => !hiddenIds.current.has(message.id)), clearedSeq.current);
    messagesRef.current = merged; setMessages(merged);
  }, []);
  const acknowledge = useCallback((message: DirectMessage | null) => {
    if (!message || !focused.current || !ownerId || AppState.currentState !== 'active' || BigInt(message.seq) <= BigInt(acknowledged.current)) return;
    acknowledged.current = message.seq;
    void messagingRepository.markRead(message.thread_id, message.id).then(() => {
      if (activeScope.current) setReadError(false);
    }).catch(() => { if (activeScope.current) setReadError(true); });
  }, [ownerId]);
  const acknowledgeRef = useRef(acknowledge);
  useEffect(() => { acknowledgeRef.current = acknowledge; }, [acknowledge]);
  const viewability = useRef({ itemVisiblePercentThreshold: 70, minimumViewTime: 300 });
  // FlatList rejects a replaced callback, including a development Fast Refresh
  // invalidating useCallback. Keep the prop stable without stale read handlers.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken<DirectMessage>[] }) => {
    const visible = viewableItems.filter(item => item.isViewable).map(item => item.item);
    visibleSeen.current = visible.sort((a,b) => BigInt(a.seq) > BigInt(b.seq) ? -1 : 1)[0] ?? null;
    acknowledgeRef.current(visibleSeen.current);
  }).current;

  useFocusEffect(useCallback(() => {
    void revision;
    if (!ownerId) return;
    focused.current = true; setLoading(!messagesRef.current.length); setReady(false); setError(null);
    const queue = createRefreshQueue(async () => {
      await actions.waitForIdle();
      const [snapshot, extended] = await Promise.all([messagingRepository.thread(id, peer), messagingRepository.actionsEnabled().catch(() => false)]);
      if (activeScope.current) setActionsEnabled(extended);
      const previous = messagesRef.current.at(-1);
      // Catch up from the last known row rather than dropping a >50-message gap.
      if (previous && snapshot.thread_id) {
        let after = previous.id;
        for (;;) {
          const page = await messagingRepository.updates(snapshot.thread_id, after);
          snapshot.page.messages = mergeDirectMessages(snapshot.page.messages, page.messages);
          if (!page.has_newer || !page.messages.length || !focused.current) break;
          after = page.messages.at(-1)!.id;
        }
      }
      if (extended && snapshot.thread_id) {
        const known = mergeDirectMessages(messagesRef.current, snapshot.page.messages);
        const updates: DirectMessage[] = [];
        for (let start = 0; start < known.length; start += 100) {
          const states = await messagingRepository.messageStates(snapshot.thread_id, known.slice(start, start + 100).map(message => message.id));
          if (!focused.current) break;
          for (const state of states) {
            if ('hidden' in state && state.hidden) hiddenIds.current.add(state.id);
            else updates.push(state as DirectMessage);
          }
        }
        snapshot.page.messages = mergeDirectMessages(snapshot.page.messages, updates).filter(message => !hiddenIds.current.has(message.id));
      }
      const confirmedText = await reconcileDraft(ownerId, snapshot.peer_id, snapshot.page.messages, messagingRepository.receipt);
      return { snapshot, confirmedText };
    }, {
      data: ({ snapshot, confirmedText }) => {
        // Reopened before the prior screen's send finished. Re-read once
        // after settlement even if realtime missed the insert.
        const flight = pendingText(ownerId, snapshot.peer_id)?.flight;
        if (flight) void flight.then(refresh, refresh);
        if (confirmedText) { setQuoteId(null); setFeedback(null); }
        if (BigInt(snapshot.cleared_seq ?? '0') > BigInt(clearedSeq.current)) {
          clearedSeq.current = snapshot.cleared_seq!;
          messagesRef.current = visibleConversationMessages(messagesRef.current, clearedSeq.current);
          visibleSeen.current = null; historyLoaded.current = false;
          setOlderLoading(false);
        }
        setThread(snapshot); updateMessages(snapshot.page.messages);
        if (!historyLoaded.current) setHasOlder(snapshot.page.has_older);
        snapshot.page.messages.some(message => confirmMedia(message, ownerId));
        setReady(true); setLoading(false); setError(null);
        acknowledge(visibleSeen.current);
      },
      error: reason => { setError(reason instanceof Error ? reason.message : '聊天加载失败。'); setReady(false); setLoading(false); },
    });
    const refresh = () => { void queue.refresh(); };
    const unsubscribe = messagingRepository.subscribe(ownerId, id === 'new' ? null : id, refresh, value => { if (focused.current) setConnected(value); });
    const appState = AppState.addEventListener('change', state => { if (state === 'active') { refresh(); acknowledge(visibleSeen.current); } });
    refresh();
    return () => { focused.current = false; queue.stop(); unsubscribe(); appState.remove(); };
  }, [acknowledge, actions, confirmMedia, id, ownerId, peer, revision, updateMessages]));

  const handlers = {
    onStart: () => { setBusy(true); setFeedback(null); },
    onError: (reason: unknown) => { setFeedback(reason instanceof Error ? reason.message : '结果未确认，请重新加载。'); },
    onSettled: () => setBusy(false),
  };
  const send = async (options?: { photos?: AvatarSelection[]; post?: { body: string; title: string } }) => {
    if (!ready || !thread || !ownerId || actions.busy || picking.current || textAttempt?.flight || (!thread.can_send && !delivery.pending && !textAttempt)) return;
    if (textAttempt && options) return;
    const isText = !delivery.pending && !photo && !attachment && !options?.post && !options?.photos?.length;
    if (options?.photos?.length) { photoQueue.current = [...options.photos]; setPhoto(options.photos[0]); setAttachment(null); candidate.current = null; }
    if (options?.post) { setAttachment(options.post); setPhoto(null); photoQueue.current = []; candidate.current = null; }
    try {
      await actions.run(async () => {
        if (isText) {
          return sendDraft(ownerId, thread.peer_id, textAttempt, { text: draft, contextual: actionsEnabled, quoteId, makeToken: newMessageToken },
            intent => intent.contextual
              ? messagingRepository.sendContext(thread.peer_id, intent, { ownerId, quoteId: intent.quoteId ?? undefined })
              : messagingRepository.send(thread.peer_id, intent));
        }
        if (photoQueue.current.length) {
          let last: DirectMessage | null = null;
          while (photoQueue.current.length) {
            if (!activeScope.current) throw Error('当前会话已关闭。');
            candidate.current ??= await chatMediaRepository.prepare(ownerId, newMessageToken(), photoQueue.current[0]);
            if (!activeScope.current) throw Error('当前会话已关闭。');
            await chatMediaRepository.upload(candidate.current);
            if (!activeScope.current) throw Error('当前会话已关闭。');
            const intent = delivery.capture(candidate.current.body); setPendingMedia(true);
            last = await (actionsEnabled ? messagingRepository.sendContext(thread.peer_id, intent, { ownerId }) : messagingRepository.send(thread.peer_id, intent));
            if (!activeScope.current) throw Error('当前会话已关闭。');
            if (!confirmMedia(last, ownerId)) throw Error('图片消息发送结果待核对，请先重新加载。');
            updateMessages([last]);
          }
          return last!;
        }
        let body = delivery.pending?.body ?? options?.post?.body ?? attachment?.body ?? '';
        if (photo) {
          candidate.current ??= await chatMediaRepository.prepare(ownerId, newMessageToken(), photo);
          if (!activeScope.current) throw new Error('当前会话已关闭。');
          await chatMediaRepository.upload(candidate.current);
          body = candidate.current.body;
        }
        if (!activeScope.current) throw new Error('当前会话已关闭。');
        if ((options?.post || attachment) && !delivery.pending && !await readSharedPost(parseChatContent(body).kind === 'post' ? body.slice('seaxx://post/'.length) : '')) throw new Error('该帖子目前不能分享，请移除后重新选择。');
        const intent = delivery.capture(body); setPendingMedia(true);
        return actionsEnabled ? messagingRepository.sendContext(thread.peer_id, intent, { ownerId }) : messagingRepository.send(thread.peer_id, intent);
      }, {
        ...handlers,
        onStart: () => { handlers.onStart(); setSending(true); },
        onSettled: () => { handlers.onSettled(); setSending(false); },
        onError: reason => { if (reason instanceof MessageRejectedError) { delivery.discard(); setPendingMedia(false); } handlers.onError(reason); },
        onSuccess: message => {
          // A retry may confirm an old row outside the loaded window. Do not
          // prepend it across a history gap and invalidate the older-page cursor.
          const oldest = messagesRef.current[0];
          if (!oldest || BigInt(message.seq) >= BigInt(oldest.seq)) updateMessages([message]);
          if (isText) setQuoteId(null);
          else confirmMedia(message, ownerId);
          setFeedback(null); setRevision(value => value + 1);
        },
      });
    } catch (reason) { setFeedback(reason instanceof Error ? reason.message : '请检查内容。'); }
  };
  const choosePhoto = async (camera: boolean) => {
    if (actions.busy || picking.current || pendingSend || !thread?.can_send) return;
    picking.current = true; setSelecting(true); setFeedback(null);
    try {
      if (!await chatMediaRepository.enabled()) throw new Error('聊天图片存储待启用；启用后可从相册选择或拍照。');
      if (!activeScope.current) return;
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('未获得相机权限，原内容仍保留。');
      if (!activeScope.current) return;
      const result = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.85 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, orderedSelection: true, selectionLimit: 9, allowsEditing: false, quality: 0.85 });
      if (!activeScope.current || result.canceled || !result.assets?.[0]) return;
      if (result.assets.length > 9) throw Error('每次最多发送 9 张图片。');
      result.assets.forEach(validateChatImage);
      picking.current = false; setSelecting(false);
      await send({ photos: result.assets });
    } catch (reason) { if (activeScope.current) setFeedback(reason instanceof Error ? reason.message : '选择失败，原内容仍保留。'); }
    finally { picking.current = false; if (activeScope.current) setSelecting(false); }
  };
  const queuePhoto = (camera: boolean) => {
    const action = () => { void choosePhoto(camera); };
    if (Platform.OS === 'ios' || Platform.OS === 'web') pickerAfterDismiss.current = action;
    setMenu('closed');
    if (Platform.OS === 'android') action();
  };
  const block = async () => {
    if (!thread || actions.busy) return;
    await actions.run(() => messagingRepository.block(thread.peer_id, !thread.own_block), {
      ...handlers, onSuccess: () => { setMenu('closed'); setReady(false); setRevision(value => value + 1); setFeedback(thread.own_block ? '已解除拉黑。' : '已拉黑，停止双方新消息。'); },
    });
  };
  const report = async () => {
    if (!thread?.thread_id || actions.busy) return;
    try {
      const reason = prepareReport(reportReason);
      if (reportIntent.current && reportIntent.current.reason !== reason) throw new Error('请先重试或关闭本次举报，再修改原因。');
      const intent = reportIntent.current ?? (reportIntent.current = { token: newMessageToken(), reason });
      await actions.run(() => messagingRepository.report(thread.thread_id!, intent.token, reason, reportedMessage), {
        ...handlers, onSuccess: () => { reportIntent.current = null; setReportReason(''); setMenu('closed'); setFeedback('举报已提交。');
          if (reportedMessage) { hiddenIds.current.add(reportedMessage); messagesRef.current = messagesRef.current.filter(item => item.id !== reportedMessage); setMessages(messagesRef.current); }
          if (!thread.peer_deleted && !thread.own_block) router.push({ pathname: '/person-actions', params: { id: thread.peer_id, mode: 'reported' } }); },
      });
    } catch (reason) { setFeedback(reason instanceof Error ? reason.message : '请检查原因。'); }
  };
  const loadOlder = async () => {
    if (!thread?.thread_id || !hasOlder || olderLoading || actions.busy) return;
    const before = messagesRef.current[0]; if (!before) return;
    const watermark = clearedSeq.current;
    setOlderLoading(true);
    try {
      const page = await messagingRepository.history(thread.thread_id, before.id);
      if (!activeScope.current || !focused.current || watermark !== clearedSeq.current) return;
      historyLoaded.current = true; updateMessages(page.messages); setHasOlder(page.has_older);
    } catch { if (activeScope.current) setFeedback('历史消息加载失败，请再试。'); }
    finally { if (activeScope.current) setOlderLoading(false); }
  };
  const control = (label: string, onPress: () => void, disabled = busy) => <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={[styles.control, disabled && { opacity: 0.4 }]}><ThemedText type="smallBold" themeColor="primary">{label}</ThemedText></Pressable>;
  const back = () => router.canGoBack() ? router.back() : router.replace('/messages');
  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: theme.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={['top', 'left', 'right']} style={[styles.root, { paddingBottom: bottomInset }]}>
        <MobileTopBar title={thread?.name ?? '聊天'} onBack={back} action={thread && ready ? <Pressable accessibilityRole="button" accessibilityLabel="聊天设置" onPress={() => setMenu('actions')} style={styles.control}><SocialIcon name="more" color={night?.ink ?? "#344A69"} /></Pressable> : undefined} />
        {authLoading ? <LoadingState label="正在加载账户…" /> : !ownerId ? <View style={styles.inset}><EmptyState title="登录后开始聊天" description="从同行主页认识彼此。" /><PrimaryButton label="登录" onPress={() => router.push('/sign-in')} /></View> : error && !thread ? <View style={styles.inset}><ErrorState message={error} onRetry={() => setRevision(value => value + 1)} /></View> : loading && !thread ? <LoadingState label="正在加载聊天…" /> : (
          <>
            {error && thread ? <View style={styles.inset}><ErrorState compact message={error} onRetry={() => setRevision(value => value + 1)} /></View> : null}
            <FlatList style={styles.root} data={[...messages].reverse()} inverted keyExtractor={item => item.id}
              keyboardShouldPersistTaps="handled" contentContainerStyle={styles.messages}
              viewabilityConfig={viewability.current} onViewableItemsChanged={onViewableItemsChanged}
              ListFooterComponent={<View><ThemedText type="small" themeColor="textSecondary" style={styles.safety}>勿发送密码、验证码或付款信息。</ThemedText>{hasOlder ? control(olderLoading ? '正在加载…' : '加载更早消息', () => { void loadOlder(); }, olderLoading) : null}</View>}
              ListEmptyComponent={<ThemedText themeColor="textSecondary" style={styles.empty}>发送第一句，开始认识彼此。</ThemedText>}
              renderItem={({ item }) => <View style={[styles.messageRow, !item.recalled && { marginVertical: 4 }, item.sender_id === ownerId && styles.mineRow]}>
                {item.removed ? <ThemedText style={styles.recalled}>该消息因违反社区规则已被移除</ThemedText> : item.recalled ? <ThemedText style={styles.recalled}>消息已撤回</ThemedText> : <Pressable accessibilityRole="button" accessibilityLabel={`消息操作：${chatPreview(item.body).slice(0, 60)}`} accessibilityHint="长按打开消息菜单" accessibilityActions={[{ name: 'longpress', label: '打开消息菜单' }]} onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'longpress' && !busy && !pendingSend && actionsEnabled) setChosenMessage(item); }} onLongPress={() => { if (!busy && !pendingSend && actionsEnabled) setChosenMessage(item); }} delayLongPress={450} style={[styles.bubble, { backgroundColor: item.sender_id === ownerId ? night?.tint ?? Brand.blueSoft : night?.surface ?? '#FFFFFF' }]}>
                  {item.quote ? <View style={styles.quotedMessage}><ThemedText numberOfLines={2} style={styles.quoteText}>{item.quote.unavailable ? '原消息已不可查看' : chatPreview(item.quote.body ?? '')}</ThemedText></View> : null}<ChatMessageContent onLongPress={() => { if (!busy && !pendingSend && actionsEnabled) setChosenMessage(item); }} body={item.body} mine={item.sender_id === ownerId} /></Pressable>}
                <ThemedText type="small" themeColor="textSecondary" style={styles.time}>{new Date(item.created_at).toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' })}</ThemedText>
              </View>} />
            <Modal transparent visible={menu !== 'closed'} animationType="slide" onRequestClose={() => { if (!busy) setMenu('closed'); }} onDismiss={() => { const next = pickerAfterDismiss.current; pickerAfterDismiss.current = null; if (activeScope.current) next?.(); }}><SafeAreaProvider><KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><SafeAreaView edges={['top', 'bottom']} style={styles.sheet}><View style={styles.sheetHeading}><ThemedText style={styles.sheetTitle}>{menu === 'actions' ? '聊天资料' : menu === 'posts' ? '分享帖子' : menu === 'add' ? '添加内容' : '聊天设置'}</ThemedText>{control('关闭', () => setMenu('closed'))}</View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.panel}>
              {menu === 'actions' && thread?.peer_deleted ? <View style={styles.menuGroup}>
                <ThemedText style={styles.peerName}>已注销用户</ThemedText>
                {thread.thread_id ? control('举报聊天', () => { setReportedMessage(null); setMenu('report'); }) : null}
              </View> : null}
              {menu === 'actions' && thread && !thread.peer_deleted ? <>
                {!thread.can_send ? <ThemedText style={styles.peerRole}>{thread.own_block ? '已加入黑名单，解除后可重新确认互动状态。' : '当前无法互动。'}</ThemedText> : <>
                <Pressable accessibilityRole="link" accessibilityLabel={`查看${thread.name}的主页`} onPress={() => { setMenu('closed'); router.push({ pathname: '/person/[id]', params: { id: thread.peer_id } }); }} style={styles.peerCard}><UserAvatar profileId={thread.peer_id} size={68} /><ThemedText style={styles.peerName}>{thread.name}</ThemedText>{thread.role ? <ThemedText style={styles.peerRole}>{displayRole(thread.role)}</ThemedText> : null}<ThemedText style={styles.relation}>{relationship ? relationship.following && relationship.followed_by ? '互相关注' : relationship.following ? '你已关注对方' : relationship.followed_by ? '对方关注了你' : '尚未互关' : relationshipFailed ? '关系状态暂不可用' : '正在读取关系…'}</ThemedText></Pressable>
                {relationshipFailed ? control('重新读取关系', () => setRelationRevision(value => value + 1)) : null}
                {relationship?.following && relationship.followed_by ? <View style={styles.mutualHint}><ThemedText style={styles.peerRole}>已经彼此关注，继续聊聊最近在做的事。</ThemedText></View> : <View style={styles.mutualHint}><ThemedText style={styles.peerRole}>无需互关也能聊天。初次交流请留意个人信息。</ThemedText><View style={styles.followRow}><PersonFollowButton profileId={thread.peer_id} accountId={ownerId ?? undefined} name={thread.name} onConfirmed={() => setRelationRevision(value => value + 1)} /></View></View>}
                </>}
                <View style={styles.menuGroup}>{control(thread.own_block ? '解除拉黑' : '加入黑名单', () => setMenu('block'))}{thread.thread_id ? control('举报聊天', () => { setReportedMessage(null); setMenu('report'); }) : null}</View>
              </> : null}
              {menu === 'add' ? <><View style={styles.addOptions}>
                <Pressable accessibilityRole="button" accessibilityLabel="相册" disabled={busy || selecting || pendingSend} onPress={() => queuePhoto(false)} style={styles.addOption}><View style={styles.addIcon}><SocialIcon name="image" color={night?.link ?? Brand.blueStrong} size={27} /></View><ThemedText style={styles.optionLabel}>相册</ThemedText></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="拍照" disabled={busy || selecting || pendingSend || Platform.OS === 'web'} onPress={() => queuePhoto(true)} style={styles.addOption}><View style={[styles.addIcon, { backgroundColor: night?.tint ?? Brand.blueSoft }]}><SocialIcon name="camera" color={night?.link ?? Brand.blueStrong} size={27} /></View><ThemedText style={styles.optionLabel}>{Platform.OS === 'web' ? '拍照（手机端）' : '拍照'}</ThemedText></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="分享帖子" disabled={busy || selecting || pendingSend} onPress={() => { setMenu('closed'); if (Platform.OS === 'ios') pickerAfterDismiss.current = () => setPostPickerOpen(true); else setPostPickerOpen(true); }} style={styles.addOption}><View style={[styles.addIcon, { backgroundColor: night?.warm ?? Brand.yellowSoft }]}><SocialIcon name="share" color={night?.muted ?? "#A07835"} size={27} /></View><ThemedText style={styles.optionLabel}>分享帖子</ThemedText></Pressable>
              </View><ThemedText style={styles.peerRole}>相册中可勾选最多 9 张图片，确认后发送。每张 JPG / PNG / WebP，≤5 MB；原先输入的文字保留。</ThemedText></> : null}

              {menu === 'block' ? <><ThemedText type="small">{thread?.own_block ? '解除你设置的拉黑？对方仍可独立限制聊天。' : '拉黑后会解除双方关注、停止新私信，并屏蔽对方的帖子、评论和群消息。'}</ThemedText><View style={styles.controls}>{control('确认', () => { void block(); })}{control('取消', () => setMenu('actions'))}</View></> : null}
              {menu === 'report' ? <><TextInput accessibilityLabel="举报原因" value={reportReason} onChangeText={setReportReason} editable={!busy && !reportIntent.current} placeholder="举报原因" multiline style={[styles.reportInput, { color:theme.text, borderColor:theme.border }]} /><View style={styles.controls}>{control('提交举报', () => { void report(); })}{control('关闭', () => { reportIntent.current = null; setMenu('closed'); })}</View></> : null}
              {menu === 'discard' ? <><ThemedText type="small">取消本地重试不会撤回可能已经发出的消息；请先重新加载核对。</ThemedText><View style={styles.controls}>{control('重新加载', () => { setMenu('closed'); setRevision(value => value + 1); })}{control('取消本地重试', () => { if (textAttempt && thread) cancelTextRetry(ownerId, thread.peer_id, textAttempt); delivery.discard(); setPendingMedia(false); photoQueue.current = []; setPhoto(null); setAttachment(null); candidate.current = null; setMenu('closed'); setFeedback('文字已保留；此操作没有撤回服务器消息。'); })}</View></> : null}
            </ScrollView></SafeAreaView></KeyboardAvoidingView></SafeAreaProvider></Modal>
            {!connected && thread ? <View style={styles.status}>{control('连接暂不可用 · 重新加载', () => setRevision(value => value + 1))}</View> : null}
            {readError ? <View style={styles.status}>{control('未读同步失败 · 重试', () => { acknowledged.current = '0'; acknowledge(visibleSeen.current); })}</View> : null}
            {thread && !thread.can_send ? <ThemedText type="small" themeColor="textSecondary" style={styles.status}>{thread.own_block ? '你已拉黑该用户。' : '当前无法发送新消息。'}</ThemedText> : null}
            {pendingSend && !busy ? <View style={styles.inset}><ActionNotice tone="uncertain" message="发送结果待核对，内容已保留。请先重新加载；需要重试时会沿用本次发送，不新建消息。" /><View style={styles.controls}>{control('重新加载核对', () => setRevision(value => value + 1), !ready)}{control('重试发送', () => { void send(); }, !ready)}{control('取消本地重试', () => setMenu('discard'))}</View></View> : null}
            {photo || attachment ? <View style={styles.attachment}>{photo ? <Image source={photo.uri} cachePolicy="memory" style={styles.attachmentPhoto} contentFit="contain" /> : <SocialIcon name="share" color={night?.link ?? Brand.blueStrong} />}<ThemedText numberOfLines={2} style={styles.attachmentLabel}>{photo ? `${sending ? '正在发送' : pendingSend ? '待核对' : '尚未发送'} · ${photoQueue.current.length || 1} 张图片` : attachment?.title}</ThemedText>{control('移除', () => { setPhoto(null); photoQueue.current = []; setAttachment(null); candidate.current = null; }, busy || pendingSend)}</View> : null}
            {quoteId ? <View style={styles.quoteContext}><ThemedText numberOfLines={2} style={styles.quoteText}>引用：{messages.find(message => message.id === quoteId)?.recalled ? '原消息已撤回' : chatPreview(messages.find(message => message.id === quoteId)?.body ?? '原消息已不可查看')}</ThemedText>{control('取消引用', () => setQuoteId(null), busy || pendingSend)}</View> : null}
            <View style={[styles.composer, { backgroundColor: theme.backgroundElement, borderTopColor: theme.border }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="添加聊天内容" disabled={!ready || busy || pendingSend || selecting || !thread?.can_send} onPress={() => setMenu('add')} style={styles.control}><SocialIcon name="plus" color={night?.muted ?? "#527198"} /></Pressable>
              <TextInput ref={input} accessibilityLabel="聊天内容" editable={Boolean(thread?.can_send) && !busy && !pendingSend && !photo && !attachment} value={draft} onChangeText={setDraft} onSubmitEditing={() => { void send(); }} placeholder={!thread?.can_send ? '暂时无法发送' : photo || attachment ? '先发送所选内容…' : '说点什么…'} placeholderTextColor={theme.textSecondary} returnKeyType="send" style={[styles.input, { color:theme.text, backgroundColor:theme.background }]} />
              <Pressable accessibilityRole="button" accessibilityLabel="发送消息" disabled={!ready || busy || pendingSend || selecting || !thread?.can_send || (!draft.trim() && !photo && !attachment)} onPress={() => { void send(); }} style={[styles.sendButton, { backgroundColor:theme.primary, opacity:ready && !busy && !pendingSend && !selecting && thread?.can_send && (draft.trim() || photo || attachment) ? 1 : 0.35 }]}><ThemedText style={styles.mineText}>{busy ? '发送中' : selecting ? '选择中' : '发送'}</ThemedText></Pressable>
            </View>
          </>
        )}
        {ownerId ? <DirectMessageActions message={chosenMessage} ownerId={ownerId} onClose={() => setChosenMessage(null)} onQuote={message => { setQuoteId(message.id); input.current?.focus(); }} onForward={setForwardSource} onReport={message => { setReportedMessage(message.id); setMenu('report'); }} onChanged={state => {
          if (state.hidden) { hiddenIds.current.add(state.id); messagesRef.current = messagesRef.current.filter(message => message.id !== state.id); setMessages(messagesRef.current); }
          else if (state.recalled) updateMessages(messagesRef.current.filter(message => message.id === state.id).map(message => ({ ...message, body: '消息已撤回', recalled: true, quote: null })));
          setRevision(value => value + 1);
        }} /> : null}
        {forwardSource && ownerId ? <DirectRecipientPicker key={`${ownerId}:${forwardSource.id}`} ownerId={ownerId} source={forwardSource} onClose={() => setForwardSource(null)} /> : null}
        {postPickerOpen && ownerId ? <PostSharePicker key={ownerId} ownerId={ownerId} onClose={() => setPostPickerOpen(false)} onSend={async post => { setPostPickerOpen(false); await send({ post: { body: sharedPostBody(post.id), title: post.title } }); }} /> : null}
        {feedback ? <View style={styles.inset}><ActionNotice message={feedback} tone={pendingSend ? 'uncertain' : 'info'} /></View> : null}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
const sheets = byScheme(night => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,59,0.28)' }, sheet: { backgroundColor: night?.inset ?? Brand.blueTint, maxHeight: '92%', borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden', width: '100%', maxWidth: 560, alignSelf: 'center' }, sheetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, minHeight: 56 }, sheetTitle: { fontSize: 17, lineHeight: 25, fontWeight: '600', color: night?.ink ?? '#243650' },
  followRow: { flexDirection: 'row', minHeight: 44 },
  peerCard: { alignItems: 'center', paddingVertical: 12, gap: 7 }, peerName: { fontSize: 21, lineHeight: 29, fontWeight: '700', color: night?.ink ?? '#243650' }, peerRole: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#718199' }, relation: { fontSize: 11, lineHeight: 19, color: night?.link ?? Brand.blueStrong, backgroundColor: night?.tint ?? Brand.blueSoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 }, mutualHint: { backgroundColor: night?.tint ?? Brand.blueSoft, borderRadius: 16, padding: 14, gap: 10 }, menuGroup: { backgroundColor: night?.surface ?? '#FFFFFF', borderRadius: 16, paddingHorizontal: 8, paddingVertical: 4 },
  addOptions: { flexDirection: 'row', gap: 8 }, addOption: { flex: 1, alignItems: 'center', paddingVertical: 12, gap: 9, minHeight: 100 }, addIcon: { width: 58, height: 58, backgroundColor: night?.tint ?? Brand.blueSoft, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }, optionLabel: { fontSize: 12, lineHeight: 20, color: night?.link ?? Brand.blueStrong, textAlign: 'center' }, attachment: { flexDirection: 'row', padding: 10, gap: 10, alignItems: 'center', backgroundColor: night?.tint ?? Brand.blueSoft }, attachmentPhoto: { width: 54, height: 54, borderRadius: 8 }, attachmentLabel: { flex: 1, fontSize: 12, lineHeight: 20, color: night?.link ?? Brand.blueStrong },
  recalled: { color: night?.muted ?? '#8993A3', fontSize: 12, lineHeight: 20, paddingVertical: 0 }, quotedMessage: { borderLeftWidth: 2, borderLeftColor: Brand.blue, paddingLeft: 8, paddingVertical: 4, marginBottom: 8, opacity: 0.8 }, quoteText: { fontSize: 12, lineHeight: 19, color: night?.muted ?? '#657080', flexShrink: 1 }, quoteContext: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8, backgroundColor: night?.inset ?? '#F4F7F8', gap: 10 },
  root: { flex: 1 }, inset: { padding:16 }, messages: { padding:16, gap:6 },
  safety: { paddingVertical:12, textAlign:'center' }, empty: { paddingVertical:32, textAlign:'center' },
  messageRow: { maxWidth:'82%', alignSelf:'flex-start', gap:4 }, mineRow: { alignSelf:'flex-end', alignItems:'flex-end' },
  bubble: { borderRadius:18, paddingHorizontal:14, paddingVertical:11 }, mineText: { color:Brand.onBlue }, time: { fontSize:11, lineHeight:14, paddingHorizontal:4 },
  composer: { borderTopWidth:StyleSheet.hairlineWidth, padding:10, flexDirection:'row', alignItems:'center', gap:8 },
  input: { flex:1, minWidth:0, height:44, borderRadius:14, paddingHorizontal:13, fontSize:16 }, sendButton: { minHeight:44, borderRadius:14, paddingHorizontal:14, alignItems:'center', justifyContent:'center' },
   panel: { padding:18, gap:14 }, controls: { flexDirection:'row', flexWrap:'wrap', gap:8 },
  control: { minHeight:44, minWidth:44, paddingHorizontal:8, justifyContent:'center' }, status: { paddingHorizontal:8 }, reportInput: { minHeight:70, maxHeight:120, padding:10, borderWidth:StyleSheet.hairlineWidth, borderRadius:10 },
}));
