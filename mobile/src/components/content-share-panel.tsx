import { router } from 'expo-router';
import { useAuth } from '@/auth/auth-context';
import { messagingRepository } from '@/data/messaging-repository';
import { sharedCommentBody, sharedPostBody } from '@/utils/chat-content';
import { startFocusedRequest } from '@/utils/focused-request';
import { UserAvatar } from './user-avatar';
import { DirectRecipientPicker, type SharePeer } from './direct-recipient-picker';
import { Brand, byScheme, Night } from '@/constants/brand';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';

export type ContentShare = { title: string; message: string; postId?: string; commentId?: string };

// This app-owned entry is deliberately separate from system sharing. No fake
// friends, successful sends or installed partner-app claims.
export function ContentSharePanel({ content, onClose, onError }: { content: ContentShare | null; onClose: () => void; onError: (message: string) => void }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const { session } = useAuth();
  const ownerId = session?.user.id;
  const [friendSnapshot, setFriendSnapshot] = useState<{ owner: string; items: SharePeer[] } | null>(null), [friendsFailed, setFriendsFailed] = useState(false), [friendRevision, setFriendRevision] = useState(0);
  const friends = friendSnapshot && friendSnapshot.owner === ownerId ? friendSnapshot.items : [];
  const [recipient, setRecipient] = useState<{ owner: string; body: string; peer?: SharePeer } | null>(null);
  const pendingRecipient = useRef<{ owner: string; body: string; peer?: SharePeer } | 'login' | null>(null);
  useEffect(() => {
    if (!content || !ownerId) return;
    return startFocusedRequest(() => messagingRepository.inbox(), { onStart: () => { setFriendsFailed(false); setFriendSnapshot(null); }, onData: value => setFriendSnapshot({ owner: ownerId, items: value.entries.filter(entry => !entry.peer_deleted).slice(0, 8).map(entry => ({ id: entry.peer_id, name: entry.name })) }), onError: () => setFriendsFailed(true), onSettled: () => {} });
  }, [content, ownerId, friendRevision]);
  const selectRecipient = (peer?: SharePeer) => {
    if (!content?.postId || pendingRecipient.current) return;
    if (!ownerId) pendingRecipient.current = 'login';
    else pendingRecipient.current = { owner: ownerId, body: content.commentId ? sharedCommentBody(content.postId, content.commentId) : sharedPostBody(content.postId), peer };
    onClose();
    if (Platform.OS === 'android') {
      const next = pendingRecipient.current; pendingRecipient.current = null;
      if (next === 'login') router.push('/sign-in'); else if (next && next.owner === ownerId) setRecipient(next);
    }
  };
  const [failure, setFailure] = useState<{ content: ContentShare; message: string } | null>(null);
  const notice = failure?.content === content ? failure.message : null;
  const pendingSystem = useRef<ContentShare | null>(null);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; pendingSystem.current = null; }; }, []);
  const openSystem = async (captured: ContentShare) => {
    try { await Share.share(captured); }
    catch { if (active.current) { const message = '暂时无法打开更多分享方式，请稍后重试。'; setFailure({ content: captured, message }); onError(message); } }
  };
  const afterDismiss = () => {
    const next = pendingRecipient.current; pendingRecipient.current = null;
    if (next === 'login') router.push('/sign-in'); else if (next && next.owner === ownerId) setRecipient(next);
    const captured = pendingSystem.current; pendingSystem.current = null;
    if (captured) void openSystem(captured);
  };
  const more = () => {
    if (!content) return;
    // iOS cannot present a system sheet over a dismissing native Modal.
    if (Platform.OS === 'ios') { pendingSystem.current = content; onClose(); }
    else void openSystem(content);
  };
  return <><Modal visible={Boolean(content)} transparent animationType="none" onDismiss={afterDismiss} onRequestClose={onClose}>
    <SafeAreaProvider><View style={styles.backdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="关闭分享面板" onPress={onClose} style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.header}>
          <View style={styles.handle} />
          <View style={styles.heading}><View style={styles.headingSpacer} /><ThemedText style={styles.title}>分享至</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="取消分享" onPress={onClose} style={styles.close}><ThemedText style={styles.closeText}>×</ThemedText></Pressable></View>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View><View style={styles.friendsHeading}><ThemedText style={styles.friendTitle}>最近联系人</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="选择分享用户" disabled={!content?.postId} onPress={() => selectRecipient()} style={styles.friendMore}><ThemedText style={styles.channelLabel}>{ownerId ? '更多' : '登录后分享'}</ThemedText></Pressable></View>
          {friends.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickFriends}>{friends.map(friend => <Pressable key={friend.id} accessibilityRole="button" accessibilityLabel={`分享给${friend.name}`} onPress={() => selectRecipient(friend)} style={styles.quickFriend}><UserAvatar profileId={friend.id} size={52} /><ThemedText numberOfLines={2} style={styles.quickName}>{friend.name}</ThemedText></Pressable>)}</ScrollView> : friendsFailed ? <Pressable accessibilityRole="button" accessibilityLabel="重新加载最近联系人" onPress={() => setFriendRevision(value => value + 1)} style={styles.friendMore}><ThemedText style={styles.hint}>联系人加载失败 · 重试</ThemedText></Pressable> : <ThemedText style={styles.emptyFriends}>{ownerId ? '选择用户，分享感兴趣的内容' : '登录后可分享给其他用户'}</ThemedText>}
          </View>
          <View style={styles.divider} />
          <View style={styles.channels}>
            <Pressable style={[styles.channel, styles.friendChannel]} accessibilityRole="button" accessibilityLabel="私信分享" disabled={!content?.postId} onPress={() => selectRecipient()}><View style={[styles.channelIcon, styles.friendIcon]}><SocialIcon name="comment" size={24} color={night?.link ?? Brand.blueStrong} /></View><ThemedText style={styles.channelLabel}>私信好友</ThemedText></Pressable>
            <View style={[styles.channel, styles.partnerChannel]} accessibilityLabel="微信分享，待接入" accessibilityState={{ disabled: true }}><View style={[styles.channelIcon, styles.partnerIcon]}><SocialIcon name="share" size={24} color={night?.link ?? Brand.blueStrong} /></View><ThemedText style={styles.channelLabel}>微信等应用</ThemedText><ThemedText style={styles.pendingLabel}>待接入</ThemedText></View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="打开系统更多分享方式" onPress={more} style={styles.more}><SocialIcon name="share" size={21} color={Brand.onBlue} /><ThemedText style={styles.moreLabel}>更多分享方式</ThemedText></Pressable>
          <ThemedText style={styles.linkHint}>分享链接供已安装 App 的用户打开原帖</ThemedText>
          {notice ? <ThemedText accessibilityLiveRegion="polite" style={styles.hint}>{notice}</ThemedText> : null}
        </ScrollView>
      </SafeAreaView>
    </View></SafeAreaProvider>
  </Modal>{recipient && recipient.owner === ownerId && ownerId ? <DirectRecipientPicker key={`${ownerId}:${recipient.body}`} ownerId={ownerId} body={recipient.body} initialPeer={recipient.peer} onClose={() => setRecipient(null)} /> : null}</>;
}
const sheets = byScheme(night => StyleSheet.create({
  friendsHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, friendMore: { minHeight: 44, minWidth: 44, justifyContent: 'center' }, quickFriends: { gap: 15, paddingTop: 6 }, quickFriend: { width: 64, alignItems: 'center', gap: 7 }, quickName: { fontSize: 11, lineHeight: 16, textAlign: 'center', color: night?.muted ?? '#657080' }, emptyFriends: { paddingVertical: 10, fontSize: 12, lineHeight: 19, color: night?.muted ?? '#8993A3' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,59,0.3)' },
  sheet: { maxHeight: '80%', width: '100%', maxWidth: 560, alignSelf: 'center', borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: night?.inset ?? Brand.blueTint, overflow: 'hidden' },
  header: { backgroundColor: night?.inset ?? Brand.blueTint },
  handle: { width: 34, height: 4, borderRadius: 2, backgroundColor: night?.border ?? Brand.blueBorder, alignSelf: 'center', marginTop: 10 },
  heading: { paddingHorizontal: 18, paddingVertical: 8, gap: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headingSpacer: { width: 44 },
  title: { fontSize: 18, lineHeight: 26, fontWeight: '600', color: night?.ink ?? '#142F53' },
  close: { width: 44, minHeight: 44, borderRadius: 16, backgroundColor: night?.inset ?? Brand.blueTint, alignItems: 'center', justifyContent: 'center' }, closeText: { fontSize: 26, lineHeight: 30, color: night?.link ?? Brand.blueStrong },
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 18, gap: 16 },
  friends: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 84, paddingVertical: 10 }, friendTitle: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: night?.ink ?? '#314565' }, divider: { height: StyleSheet.hairlineWidth, backgroundColor: night?.border ?? Brand.blueBorder },
  hint: { fontSize: 12, lineHeight: 19, color: night?.muted ?? '#657080' }, linkHint: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#77869C', textAlign: 'center' },
  channels: { flexDirection: 'row', gap: 10 }, channel: { flex: 1, minHeight: 112, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 18 },
  friendChannel: { backgroundColor: night?.tint ?? Brand.blueSoft }, partnerChannel: { backgroundColor: night?.tint ?? Brand.blueSoft }, channelIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 2 }, friendIcon: { backgroundColor: night?.tint ?? Brand.blueSoft, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, partnerIcon: { backgroundColor: night?.border ?? Brand.blueBorder },
  channelLabel: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: night?.ink ?? '#314565' }, pendingLabel: { fontSize: 10, lineHeight: 16, color: night?.muted ?? '#61738E' },
  more: { minHeight: 56, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: Brand.blue }, moreLabel: { fontSize: 15, lineHeight: 22, includeFontPadding: false, textAlignVertical: 'center', textAlign: 'center', padding: 0, fontWeight: '600', color: Brand.onBlue },
}));
