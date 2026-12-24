import { filteredContentMessage } from '@/utils/moderation';
import { Brand } from '@/constants/brand';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { UserAvatar } from '@/components/user-avatar';
import { eventGroupRepository as groups } from '@/data/event-group-repository';
import { newMessageToken } from '@/data/messaging-repository';
import { useBottomBarInset } from '@/hooks/use-bottom-bar-inset';
import { useTheme } from '@/hooks/use-theme';
import { createDeliveryIntent, createRefreshQueue, mergeDirectMessages, prepareReport } from '@/utils/direct-messaging';
import { visibleConversationMessages } from '@/utils/conversation-inbox';
import { conversationRepository } from '@/data/conversation-repository';
import { canJoinGroup, groupAccessLabel, type EventGroupSnapshot, type GroupMember, type GroupMessage } from '@/utils/event-groups';
import { createInteractionGate } from '@/utils/post-interactions';
import { displayNameOrDefault } from '@/utils/display-name';

export default function EventChatScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { session, isLoading } = useAuth();
  const id = typeof params.id === 'string' ? params.id : '';
  return <EventChat key={`${session?.user.id ?? 'guest'}:${id}`} id={id} ownerId={session?.user.id ?? null} authLoading={isLoading} />;
}

function EventChat({ id, ownerId, authLoading }: { id: string; ownerId: string | null; authLoading: boolean }) {
  const theme = useTheme();
  const bottom = useBottomBarInset();
  const [snapshot, setSnapshot] = useState<EventGroupSnapshot | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const cache = useRef<GroupMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [revision, setRevision] = useState(0);
  const [menu, setMenu] = useState<'closed' | 'members' | 'enable' | 'leave' | 'report' | 'remove' | 'discard'>('closed');
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [membersMore, setMembersMore] = useState(false);
  const [memberError, setMemberError] = useState(false);
  const [target, setTarget] = useState<GroupMember | null>(null);
  const [reason, setReason] = useState('');
  const [reportLocked, setReportLocked] = useState(false);
  const [reportedMessage, setReportedMessage] = useState<GroupMessage | null>(null);
  const reportIntent = useRef<{ token: string; reason: string } | null>(null);
  const focused = useRef(false);
  const active = useRef(true);
  const epoch = useRef(0);
  const visible = useRef<GroupMessage | null>(null);
  const acknowledged = useRef('0');
  const clearedSeq = useRef('0');
  const [readError, setReadError] = useState(false);
  const [actions] = useState(createInteractionGate);
  const [delivery] = useState(() => createDeliveryIntent(newMessageToken));
  const controlsEnabled = typeof snapshot?.cleared_seq === 'string';
  useFocusEffect(useCallback(() => {
    if (!ownerId || !controlsEnabled) return;
    return conversationRepository.subscribe(ownerId, () => setRevision(value => value + 1));
  }, [ownerId, controlsEnabled]));
  useEffect(() => { active.current = true; actions.activate(); return () => { active.current = false; actions.deactivate(); }; }, [actions]);

  const clearPrivate = useCallback(() => {
    epoch.current++;
    cache.current = []; setMessages([]); setMembers([]); setMembersMore(false); visible.current = null;
  }, []);
  const merge = useCallback((rows: GroupMessage[]) => {
    cache.current = visibleConversationMessages(mergeDirectMessages(cache.current, rows), clearedSeq.current) as GroupMessage[]; setMessages(cache.current);
  }, []);
  const acknowledge = useCallback((message: GroupMessage | null) => {
    if (!message || !focused.current || AppState.currentState !== 'active' || BigInt(message.seq) <= BigInt(acknowledged.current)) return;
    acknowledged.current = message.seq;
    void groups.markRead(id, message.id).then(() => { if (active.current) setReadError(false); })
      .catch(() => { if (active.current) { acknowledged.current = '0'; setReadError(true); } });
  }, [id]);
  const [viewConfig] = useState(() => ({ itemVisiblePercentThreshold: 70, minimumViewTime: 300 }));
  const onVisible = useCallback(({ viewableItems }: { viewableItems: ViewToken<GroupMessage>[] }) => {
    visible.current = viewableItems.filter(item => item.isViewable).map(item => item.item)
      .sort((a, b) => BigInt(a.seq) > BigInt(b.seq) ? -1 : 1)[0] ?? null;
    acknowledge(visible.current);
  }, [acknowledge]);

  useFocusEffect(useCallback(() => {
    void revision;
    if (!ownerId) return;
    focused.current = true; epoch.current++;
    setLoading(true); setReady(false); setError(null);
    const queue = createRefreshQueue(async () => {
      await actions.waitForIdle();
      const generation = epoch.current;
      const next = await groups.snapshot(id);
      // Revalidate already displayed history. A fresh page can omit a reported
      // message or replace its body after a block or review on another device.
      const oldest = cache.current[0]?.seq;
      let first = next.page.messages[0];
      const loadedPages = Math.ceil(cache.current.length / 50);
      for (let page = 1; page < loadedPages && next.membership === 'active' && oldest && first && BigInt(first.seq) > BigInt(oldest) && next.page.has_older; page++) {
        const older = await groups.snapshot(id, first.id);
        if (!focused.current || generation !== epoch.current || older.membership !== 'active') return { next: older, generation };
        if (!older.page.messages.length) break;
        next.page.messages = [...older.page.messages, ...next.page.messages];
        next.page.has_older = older.page.has_older;
        first = next.page.messages[0];
      }
      return { next, generation };
    }, {
      data: ({ next, generation }) => {
        if (generation !== epoch.current) return;
        if (BigInt(next.cleared_seq ?? '0') > BigInt(clearedSeq.current)) {
          clearedSeq.current = next.cleared_seq!;
          cache.current = visibleConversationMessages(cache.current, clearedSeq.current);
          visible.current = null; setHasOlder(next.page.has_older);
          epoch.current++;
        }
        setSnapshot(next); setReady(true); setLoading(false); setError(null);
        if (next.membership !== 'active') { clearPrivate(); setMenu('closed'); setHasOlder(false); return; }
        cache.current = [];
        setHasOlder(next.page.has_older);
        merge(next.page.messages);
        if (next.page.messages.some(message => delivery.confirm(message, ownerId))) { setPending(false); setDraft(''); setFeedback('已发送。'); }
      },
      error: failure => {
        setReady(false); setLoading(false); clearPrivate(); setSnapshot(null); setMenu('closed');
        setError(failure instanceof Error ? failure.message : '活动群加载失败。');
      },
    });
    const refresh = () => { if (AppState.currentState === 'active' && focused.current) void queue.refresh(); };
    const unsubscribe = groups.subscribe(ownerId, id, refresh);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    // Removed-member updates may no longer pass RLS; periodically revalidate access.
    const timer = setInterval(refresh, 15_000);
    refresh();
    return () => { focused.current = false; epoch.current++; queue.stop(); unsubscribe(); listener.remove(); clearInterval(timer); };
  }, [actions, clearPrivate, delivery, id, merge, ownerId, revision]));

  const run = async <T,>(task: () => Promise<T>, done: (value: T) => void) => {
    if (actions.busy) return;
    epoch.current++; // Invalidate in-flight reads before a membership mutation.
    await actions.run(task, {
      onStart: () => { setBusy(true); setFeedback(null); },
      onSuccess: value => { done(value); setRevision(value => value + 1); },
      onError: failure => { if (failure instanceof Error && failure.message === filteredContentMessage) { delivery.discard(); setPending(false); } setFeedback(failure instanceof Error ? failure.message : '结果未确认，请重新加载。'); },
      onSettled: () => setBusy(false),
    });
  };
  const send = async () => {
    if (!ownerId || !ready || snapshot?.membership !== 'active' || actions.busy) return;
    try {
      const intent = delivery.capture(draft); setPending(true);
      await run(() => groups.send(id, intent), message => {
        if (!delivery.confirm(message, ownerId)) throw new Error('未收到当前账户的准确确认，文字仍保留。');
        setDraft(''); setPending(false);
        setFeedback('已发送。');
      });
    } catch (failure) { setFeedback(failure instanceof Error ? failure.message : '请检查输入。'); }
  };
  const loadMembers = async (more = false) => {
    if (!ready || snapshot?.membership !== 'active' || actions.busy) return;
    const generation = epoch.current;
    setMenu('members'); setMemberError(false); setBusy(true);
    try {
      const page = await groups.members(id, more ? members.at(-1)?.profile_id : null);
      if (!active.current || generation !== epoch.current) return;
      setMembers(more ? [...members, ...page.members.filter(row => !members.some(old => old.profile_id === row.profile_id))] : page.members); setMembersMore(page.has_more);
    } catch { if (active.current && generation === epoch.current) { setMembers([]); setMemberError(true); } }
    finally { if (active.current) setBusy(false); }
  };
  const older = async () => {
    if (!ready || !hasOlder || busy || !cache.current.length) return;
    const generation = epoch.current; setBusy(true);
    try {
      const page = await groups.snapshot(id, cache.current[0].id);
      if (!active.current || generation !== epoch.current) return;
      if (page.membership !== 'active') { clearPrivate(); setSnapshot(page); setMenu('closed'); return; }
      merge(page.page.messages); setHasOlder(page.page.has_older);
    } catch { if (active.current) { clearPrivate(); setReady(false); setFeedback('历史消息未能加载，请重新加载核对权限。'); } }
    finally { if (active.current) setBusy(false); }
  };
  const report = async () => {
    try {
      const clean = prepareReport(reason);
      if (reportIntent.current && reportIntent.current.reason !== clean) throw new Error('请先重试或关闭本次举报。');
      const intent = reportIntent.current ?? (reportIntent.current = { token: newMessageToken(), reason: clean });
      setReportLocked(true);
      await run(() => groups.report(id, intent.token, intent.reason, reportedMessage?.id), () => { setMenu('closed'); setReason(''); reportIntent.current = null; setReportLocked(false); setFeedback('举报已提交。'); if (reportedMessage) {
        cache.current = cache.current.filter(item => item.id !== reportedMessage.id); setMessages(cache.current);
        if (!reportedMessage.sender_deleted) router.push({ pathname: '/person-actions', params: { id: reportedMessage.sender_id, mode: 'reported' } });
      } });
    } catch (failure) { setFeedback(failure instanceof Error ? failure.message : '请检查原因。'); }
  };
  const member = snapshot?.membership === 'active';
  return <KeyboardAvoidingView style={[styles.root, { backgroundColor: theme.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.root, { paddingBottom: bottom }]}>
      <MobileTopBar title={snapshot?.title ?? '活动讨论'} onBack={() => router.canGoBack() ? router.back() : router.replace('/messages')} action={member && ready ? <GroupControl label="成员" disabled={busy} onPress={() => { void loadMembers(); }} /> : ownerId ? <GroupControl label="刷新" disabled={busy} onPress={() => setRevision(value => value + 1)} /> : undefined} />
      {member && snapshot?.cancelled && <ThemedText type="small" style={{ paddingHorizontal: 16 }}>活动已取消，现有成员仍可交流。退出后无法再次加入。</ThemedText>}
      {authLoading ? <LoadingState label="正在加载账户…" /> : !ownerId ? <View style={styles.panel}><EmptyState title="登录后加入活动讨论" description="加入前不会展示成员和聊天记录。" /><PrimaryButton label="登录" onPress={() => router.push('/sign-in')} /></View> : error ? <View style={styles.panel}><ErrorState message={error} onRetry={() => setRevision(value => value + 1)} /></View> : loading && !snapshot ? <LoadingState label="正在加载活动群…" /> : !member ? <View style={styles.panel}>
        <EmptyState title={snapshot?.title ?? '活动讨论'} description={snapshot ? groupAccessLabel(snapshot) : '请重新加载。'} />
        {snapshot && canJoinGroup(snapshot) ? <PrimaryButton label="加入活动群" disabled={busy || !ready} onPress={() => { void run(() => groups.join(id), () => setFeedback('已加入活动群。')); }} /> : null}
        {snapshot && !snapshot.cancelled && !snapshot.enabled && snapshot.organizer_id === ownerId ? <GroupControl label="开启活动群" disabled={busy} onPress={() => setMenu('enable')} /> : null}
      </View> : <>
        <FlatList style={styles.root} inverted data={[...messages].reverse()} keyExtractor={item => item.id} contentContainerStyle={styles.list}
          viewabilityConfig={viewConfig} onViewableItemsChanged={onVisible} keyboardShouldPersistTaps="handled"
          ListFooterComponent={<View><ThemedText type="small" themeColor="textSecondary" style={styles.notice}>活动群内成员可查看历史消息。勿发送密码或付款信息。</ThemedText>{hasOlder ? <GroupControl label="加载更早消息" disabled={busy} onPress={() => { void older(); }} /> : null}</View>}
          ListEmptyComponent={<ThemedText themeColor="textSecondary" style={styles.notice}>还没有消息，聊聊这次活动吧。</ThemedText>}
          renderItem={({ item }) => <View style={[styles.row, item.sender_id === ownerId && styles.mine]}>
            {item.sender_id !== ownerId && !item.sender_deleted ? <UserAvatar profileId={item.sender_id} size={30} /> : null}
            <View style={styles.message}><ThemedText type="small" themeColor="textSecondary">{item.sender_id === ownerId ? '我' : displayNameOrDefault(item.sender_name)}</ThemedText><Pressable accessibilityRole="button" accessibilityHint="长按举报消息" disabled={item.sender_id === ownerId || item.removed} onLongPress={() => { setReportedMessage(item); setMenu('report'); }} style={[styles.bubble, { minHeight: 44, minWidth: 44, justifyContent: 'center' }, { backgroundColor: item.sender_id === ownerId ? theme.primary : theme.backgroundElement }]}><ThemedText style={item.sender_id === ownerId ? styles.white : undefined}>{item.removed ? '该消息因违反社区规则已被移除' : item.body}</ThemedText></Pressable><ThemedText type="small" themeColor="textSecondary">{new Date(item.created_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</ThemedText></View>
          </View>} />
        {pending && !busy ? <View style={styles.panel}><ActionNotice tone="uncertain" message="发送结果待核对，文字已保留。请先重新加载，不必重新输入或新建消息。" /><View style={styles.controls}><GroupControl label="重新加载核对" onPress={() => setRevision(value => value + 1)} /><GroupControl label="重试发送" onPress={() => { void send(); }} disabled={!ready} /><GroupControl label="取消本地重试" onPress={() => setMenu('discard')} /></View></View> : null}
        <View style={[styles.composer, { backgroundColor: theme.backgroundElement }]}>
          <TextInput accessibilityLabel="活动群消息" value={draft} onChangeText={setDraft} editable={!busy && !pending && ready} placeholder="说点什么…" placeholderTextColor={theme.textSecondary} returnKeyType="send" onSubmitEditing={() => { void send(); }} style={[styles.input, { color: theme.text, backgroundColor: theme.background }]} />
          <Pressable accessibilityRole="button" disabled={busy || pending || !ready || !draft.trim()} onPress={() => { void send(); }} style={[styles.send, { backgroundColor: theme.primary, opacity: busy || pending || !ready || !draft.trim() ? 0.4 : 1 }]}><ThemedText style={styles.white}>{busy ? '处理中' : '发送'}</ThemedText></Pressable>
        </View>
      </>}
      {menu !== 'closed' ? <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
        {menu === 'enable' ? <><ThemedText type="small">开启一个活动群并加入？登录用户可主动加入、阅读成员与历史。不开启推送。</ThemedText><GroupControl label="确认开启" disabled={busy} onPress={() => { void run(() => groups.enable(id), () => setMenu('closed')); }} /></> : null}
        {menu === 'members' ? <>
          <ThemedText type="smallBold">群成员</ThemedText>
          <ScrollView style={{ maxHeight: 210 }}>{members.map(person => <View key={person.profile_id} style={styles.member}>
            <UserAvatar profileId={person.profile_id} size={30} /><ThemedText style={{ flex: 1 }}>{person.name}{person.profile_id === snapshot?.organizer_id ? ' · 主办方' : ''}</ThemedText>
            {snapshot?.organizer_id === ownerId && person.profile_id !== ownerId ? <GroupControl label="移出" disabled={busy} onPress={() => { setTarget(person); setMenu('remove'); }} /> : null}
          </View>)}</ScrollView>
          {memberError ? <GroupControl label="成员加载失败 · 重试" disabled={busy} onPress={() => { void loadMembers(); }} /> : null}
          {membersMore ? <GroupControl label="更多成员" disabled={busy} onPress={() => { void loadMembers(true); }} /> : null}
          <View style={styles.controls}><GroupControl label="举报群聊" disabled={busy} onPress={() => { setReportedMessage(null); setMenu('report'); }} /><GroupControl label="退出活动群" disabled={busy} onPress={() => setMenu('leave')} /><GroupControl label="重新加载" disabled={busy} onPress={() => { setMenu('closed'); setRevision(value => value + 1); }} /></View>
        </> : null}
        {menu === 'leave' ? <><ThemedText type="small">{snapshot?.cancelled ? '活动已取消，退出后无法重新加入或查看历史。' : '退出后不可查看成员及历史，再次加入可恢复。'}不会删除你已发出的消息。</ThemedText><GroupControl label="确认退出" disabled={busy} onPress={() => { void run(() => groups.leave(id), () => { clearPrivate(); setMenu('closed'); setReady(false); }); }} /></> : null}
        {menu === 'remove' && target ? <><ThemedText type="small">将 {target.name} 移出？对方不能自行重新加入，已有消息保留。</ThemedText><GroupControl label="确认移出" disabled={busy} onPress={() => { void run(() => groups.remove(id, target.profile_id), () => { setMembers([]); setMenu('closed'); setFeedback('已移出该成员。'); }); }} /></> : null}
        {menu === 'report' ? <><TextInput accessibilityLabel="活动群举报原因" value={reason} editable={!busy && !reportLocked} onChangeText={setReason} multiline placeholder="填写 1–500 字原因" style={[styles.report, { color: theme.text, borderColor: theme.border }]} /><GroupControl label="提交举报" disabled={busy} onPress={() => { void report(); }} /></> : null}
        {menu === 'discard' ? <><ThemedText type="small">取消本地重试不会撤回可能已发出的消息，请先重新加载核对。</ThemedText><GroupControl label="确认取消本地重试" disabled={busy} onPress={() => { delivery.discard(); setPending(false); setMenu('closed'); }} /></> : null}
        <GroupControl label="关闭" disabled={busy} onPress={() => { setMenu('closed'); reportIntent.current = null; setReportLocked(false); }} />
      </View> : null}
      {readError ? <GroupControl label="未读同步失败 · 重试" disabled={busy} onPress={() => acknowledge(visible.current)} /> : null}
      {feedback ? <View style={styles.panel}><ActionNotice message={feedback} tone={pending ? 'uncertain' : 'info'} /></View> : null}
    </SafeAreaView>
  </KeyboardAvoidingView>;
}
function GroupControl({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.control}><ThemedText type="smallBold" themeColor="primary">{label}</ThemedText></Pressable>;
}
const styles = StyleSheet.create({
  root: { flex: 1 }, panel: { padding: 14, gap: 8 }, list: { padding: 14, gap: 14 }, notice: { textAlign: 'center', paddingVertical: 20 },
  row: { flexDirection: 'row', gap: 8, alignSelf: 'flex-start', maxWidth: '85%' }, mine: { alignSelf: 'flex-end' }, message: { gap: 4, flexShrink: 1 },
  bubble: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }, white: { color: Brand.onBlue },
  control: { minHeight: 44, minWidth: 44, paddingHorizontal: 12, justifyContent: 'center' }, controls: { flexDirection: 'row', flexWrap: 'wrap' },
  composer: { flexDirection: 'row', padding: 10, gap: 8, alignItems: 'center' }, input: { height: 44, flex: 1, minWidth: 0, paddingHorizontal: 14, paddingVertical: 0, borderRadius: 14, fontSize: 16 },
  send: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 14 }, member: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  report: { minHeight: 70, maxHeight: 120, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10 }, 
});
