import { Brand, byScheme, Night } from '@/constants/brand';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { PostComment } from '@/data/community-repository';
import { commentThreads, type CommentEngagement } from '@/utils/comment-discussion';
import { socialCountLabel } from '@/utils/profile-social';
import { UserAvatar } from './user-avatar';
import { CommentText } from './comment-text';
import { SocialIcon, type SocialIconName } from './social-icon';
import { ThemedText } from './themed-text';

type Props = {
  highlight?: string; targetRef: React.RefObject<View | null>; onDelete: (comment: PostComment) => void;
  accountId?: string; onBlock: (comment: PostComment) => void; targetId?: string; comments: PostComment[]; postAuthorId?: string; states: Map<string, CommentEngagement>; ready: boolean;
  pendingId: string | null; canReply: boolean; onReply: (comment: PostComment) => void;
  onLike: (comment: PostComment) => void; onHide: (comment: PostComment) => void; onSave: (comment: PostComment) => void;
  onShare: (comment: PostComment) => void; onReport: (comment: PostComment) => void; onMenuOpen?: () => void };

export function CommentThreadList(props: Props) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<PostComment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  useEffect(() => () => { pendingAction.current = null; }, []);
  const afterDismiss = () => { const run = pendingAction.current; pendingAction.current = null; run?.(); };
  const openMenu = (comment: PostComment) => { props.onMenuOpen?.(); setConfirmDelete(false); setMenu(comment); };
  const menuState = menu ? props.states.get(menu.id) : undefined;
  const threads = commentThreads(props.comments);
  const closed = Boolean(menu?.parentId && props.comments.some(row => row.id === menu.parentId && row.deleted));
  const select = (action: 'delete' | 'reply' | 'hide' | 'block' | 'report' | 'save' | 'share') => {
    if (!menu) return;
    const target = menu;
    const run = () => ({ delete: props.onDelete, reply: props.onReply, hide: props.onHide, block: props.onBlock, report: props.onReport, save: props.onSave, share: props.onShare })[action](target);
    // iOS waits for native dismissal; Web must also release its focus trap
    // before focusing the composer (otherwise it restores focus to More).
    if (Platform.OS !== 'android') pendingAction.current = run;
    setMenu(null);
    if (Platform.OS === 'android') run();
  };
  return <>
    {threads.map(({ root, replies }) => {
      const isExpanded = expanded[root.id] ?? replies.some(comment => comment.id === props.targetId);
      return <View key={root.id} style={styles.thread}>
      {root.deleted ? <ThemedText style={styles.time}>该评论已删除 · 已停止回复</ThemedText> :
        <CommentRow {...props} comment={root} onMenu={() => openMenu(root)} />}
      {(root.deleted || !props.states.get(root.id)?.hidden) && replies.length ? <View style={styles.replies}>
        {(isExpanded ? replies : replies.slice(0, 2)).map(comment => <CommentRow key={comment.id} {...props} canReply={props.canReply && !root.deleted} comment={comment} nested onMenu={() => openMenu(comment)} />)}
        {replies.length > 2 ? <Pressable accessibilityRole="button" accessibilityLabel={`${isExpanded ? '收起' : '展开'}${root.author}评论下的回复`} onPress={() => setExpanded(previous => ({ ...previous, [root.id]: !isExpanded }))} style={styles.expand}>
          <ThemedText style={styles.expandLabel}>{isExpanded ? '收起回复' : `展开 ${replies.length - 2} 条回复`}⌄</ThemedText>
        </Pressable> : null}
      </View> : null}
    </View>; })}
    <Modal visible={Boolean(menu)} transparent animationType="none" onDismiss={afterDismiss} onRequestClose={() => setMenu(null)}>
      <SafeAreaProvider><View style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="关闭评论菜单" onPress={() => setMenu(null)} style={StyleSheet.absoluteFill} />
        <SafeAreaView edges={['bottom']} style={styles.menu}>
          <View style={styles.handle} />
          <View style={styles.menuHeading}><View style={styles.menuAccent} /><ThemedText style={styles.menuTitle}>这条评论</ThemedText></View>
          <View style={styles.menuPreviewCard}>{menu?.authorId ? <UserAvatar profileId={menu.authorId} size={32} /> : null}<View style={styles.copy}><ThemedText numberOfLines={1} style={styles.menuAuthor}>{menu?.author}</ThemedText><ThemedText numberOfLines={2} style={styles.menuPreview}>{menu?.body}</ThemedText></View></View>
          <ScrollView contentContainerStyle={styles.menuBody}>
            {confirmDelete && menu?.authorId && menu.authorId === props.accountId ? <View style={styles.actionGroup}>
              <ThemedText style={styles.menuLabel}>{menu.parentId ? '删除后无法恢复这条回复。' : '删除后无法恢复。已有回复会保留，其他人无法继续回复。'}</ThemedText>
              <Pressable accessibilityRole="button" onPress={() => select('delete')} style={styles.menuAction}><ThemedText themeColor="error">确认删除</ThemedText></Pressable>
            </View> : <>
            <View style={styles.actionGroup}>
              <Pressable accessibilityRole="button" accessibilityLabel="菜单回复评论" disabled={!props.canReply || closed} onPress={() => select('reply')} style={[styles.menuAction, (!props.canReply || closed) && styles.disabled]}><MenuIcon name="comment" tone="blue" /><ThemedText style={styles.menuLabel}>回复</ThemedText><ThemedText style={styles.menuHint}>继续交流</ThemedText></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="分享这条评论" onPress={() => select('share')} style={styles.menuAction}><MenuIcon name="share" tone="lavender" /><ThemedText style={styles.menuLabel}>分享</ThemedText></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={menuState?.saved ? '取消收藏这条评论' : '收藏这条评论'} disabled={!props.ready || !menuState || Boolean(props.pendingId)} onPress={() => select('save')} style={[styles.menuAction, (!props.ready || !menuState || Boolean(props.pendingId)) && styles.disabled]}><MenuIcon name={menuState?.saved ? 'starFilled' : 'star'} tone={menuState?.saved ? 'blue' : 'sun'} /><ThemedText style={styles.menuLabel}>{menuState?.saved ? '取消收藏' : '收藏'}</ThemedText><ThemedText style={styles.menuHint}>仅自己可见</ThemedText></Pressable>
            </View>
            <View style={styles.actionGroup}>
              <Pressable accessibilityRole="button" accessibilityLabel="菜单不喜欢或恢复评论" disabled={!props.ready || !menuState || Boolean(props.pendingId)} onPress={() => select('hide')} style={[styles.menuAction, (!props.ready || !menuState || Boolean(props.pendingId)) && styles.disabled]}><MenuIcon name="hide" tone="quiet" /><ThemedText style={styles.menuLabel}>{menuState?.hidden ? '恢复显示' : '不喜欢'}</ThemedText><ThemedText style={styles.menuHint}>仅对我折叠</ThemedText></Pressable>
              {props.accountId && menu?.authorId && menu.authorId !== props.accountId && <Pressable accessibilityRole="button" onPress={() => select('block')} style={styles.menuAction}><MenuIcon name="hide" tone="quiet" /><ThemedText style={styles.menuLabel}>拉黑作者</ThemedText></Pressable>}
              {props.accountId && menu?.authorId === props.accountId ?
                <Pressable accessibilityRole="button" disabled={!props.canReply || Boolean(props.pendingId)} onPress={() => setConfirmDelete(true)} style={styles.menuAction}><ThemedText themeColor="error">删除我的评论</ThemedText></Pressable> :
              <Pressable accessibilityRole="button" accessibilityLabel="举报这条评论" onPress={() => select('report')} style={styles.menuAction}><View style={[styles.menuIcon, { backgroundColor: night?.alert ?? '#FFE9E3' }]}><ThemedText style={styles.reportMark}>!</ThemedText></View><ThemedText style={styles.menuLabel}>举报</ThemedText></Pressable>}
            </View></>}
            <Pressable accessibilityRole="button" accessibilityLabel="取消评论菜单" onPress={() => setMenu(null)} style={styles.cancel}><ThemedText style={styles.cancelLabel}>取消</ThemedText></Pressable>
          </ScrollView>
        </SafeAreaView>
      </View></SafeAreaProvider>
    </Modal>
  </>;
}
const menuPalette = { blue: { background: Brand.blueSoft, ink: Brand.blue }, lavender: { background: Brand.blueSoft, ink: Brand.blueStrong }, sun: { background: Brand.yellowSoft, ink: Brand.onYellow }, quiet: { background: '#EDF1F6', ink: '#61738E' } };
function MenuIcon({ name, tone }: { name: SocialIconName; tone: keyof typeof menuPalette }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <View pointerEvents="none" style={[styles.menuIcon, { backgroundColor: menuPalette[tone].background }]}><SocialIcon name={name} size={20} color={menuPalette[tone].ink} /></View>;
}
function CommentRow({ comment, nested = false, onMenu, ...props }: Props & { comment: PostComment; nested?: boolean; onMenu: () => void }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const state = props.states.get(comment.id);
  const disabled = !props.ready || !state || Boolean(props.pendingId);
  const target = props.comments.find(item => item.id === comment.replyToId);
  return <View collapsable={false} ref={props.targetId === comment.id ? props.targetRef : undefined} style={[styles.row, props.highlight === comment.id && styles.highlighted]} testID={`comment-${comment.id}`}>
    <Pressable accessibilityRole="link" accessibilityLabel={`查看${comment.author}的主页`} disabled={!comment.authorId} onPress={() => comment.authorId && router.push({ pathname: '/person/[id]', params: { id: comment.authorId } })} style={styles.avatar}>
      {comment.authorId ? <UserAvatar profileId={comment.authorId} size={nested ? 26 : 34} /> : null}
    </Pressable>
    <View style={styles.copy}>
      <View style={styles.nameRow}><ThemedText style={styles.name}>{comment.author}</ThemedText>{comment.authorId && comment.authorId === props.postAuthorId ? <ThemedText style={styles.badge}>作者</ThemedText> : null}</View>
      {state?.hidden ? <View style={styles.folded}><ThemedText style={styles.time}>已对你折叠</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={`恢复${comment.author}的评论`} disabled={disabled} onPress={() => props.onHide(comment)} style={styles.reply}><ThemedText style={styles.blue}>恢复显示</ThemedText></Pressable></View> : <Pressable accessibilityRole="button" accessibilityLabel={`${comment.author}的评论：${comment.body}`} accessibilityHint={props.canReply ? '点按回复，长按打开评论菜单' : '长按打开评论菜单'} onPress={() => props.canReply && props.onReply(comment)} onLongPress={onMenu} delayLongPress={450}
        accessibilityActions={[{ name: 'longpress', label: '打开评论菜单' }]} onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'longpress') onMenu(); }}>
        {nested && comment.replyToId !== comment.parentId ? <ThemedText style={styles.replyTo}>回复 {target?.author ?? '原评论'}：</ThemedText> : null}
        <CommentText text={comment.body} style={styles.body} />
      </Pressable>}
      <View style={styles.footer}>
        <View style={styles.timeReply}><ThemedText numberOfLines={1} style={styles.time}>{comment.createdAt}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={`回复${comment.author}的评论`} disabled={!props.canReply} onPress={() => props.onReply(comment)} style={[styles.reply, !props.canReply && styles.disabled]}><ThemedText style={styles.time}>回复</ThemedText></Pressable></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${state?.liked ? '取消点赞' : '点赞'}${comment.author}的评论`} accessibilityHint={state ? `共 ${state.count} 个赞` : '数量待确认'} accessibilityState={{ selected: state?.liked ?? false, disabled, busy: props.pendingId === comment.id }} disabled={disabled} onPress={() => props.onLike(comment)} style={[styles.action, props.pendingId === comment.id && styles.pendingAction]}>
          <SocialIcon name={state?.liked ? 'heartFilled' : 'heart'} size={18} color={state?.liked ? night?.link ?? Brand.blueStrong : night?.muted ?? '#87909D'} /><ThemedText numberOfLines={1} style={styles.count}>{state ? state.count ? socialCountLabel(state.count) : '' : '—'}</ThemedText>
        </Pressable>
        {!state?.hidden ? <Pressable accessibilityRole="button" accessibilityLabel={`不喜欢${comment.author}的评论`} accessibilityHint="仅对你折叠，可恢复，不改变公开点赞数" disabled={disabled} onPress={() => props.onHide(comment)} style={[styles.action, disabled && styles.disabled]}><SocialIcon name="hide" size={17} color={night?.muted ?? "#87909D"} /></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={`打开${comment.author}的评论菜单`} onPress={onMenu} style={styles.action}><ThemedText style={styles.dots}>···</ThemedText></Pressable>
      </View>
    </View>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  highlighted: { backgroundColor: night?.inset ?? Brand.blueTint, borderRadius: 12 },
  thread: { paddingVertical: 8 }, row: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  avatar: { minWidth: 44, minHeight: 44, alignItems: 'center' }, copy: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }, name: { color: night?.muted ?? '#87909D', fontSize: 12, lineHeight: 19 }, badge: { color: night?.link ?? Brand.blueStrong, fontSize: 10, lineHeight: 16 },
  body: { fontSize: 15, lineHeight: 23, color: night?.ink ?? '#303640' }, replyTo: { fontSize: 12, lineHeight: 20, color: night?.link ?? Brand.blueStrong },
  footer: { flexDirection: 'row', alignItems: 'center' }, timeReply: { flex: 1, minWidth: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  time: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#87909D', flexShrink: 1 }, reply: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  action: { minWidth: 44, maxWidth: 56, minHeight: 44, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }, count: { fontSize: 11, lineHeight: 16, color: night?.muted ?? '#87909D', flexShrink: 1 }, dots: { fontSize: 22, lineHeight: 24, color: night?.muted ?? '#87909D' },
  replies: { marginLeft: 43, gap: 4 }, expand: { minHeight: 44, paddingLeft: 43, justifyContent: 'center' }, expandLabel: { color: night?.link ?? Brand.blueStrong, fontSize: 12, lineHeight: 20 },
  folded: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, blue: { color: night?.link ?? Brand.blueStrong, fontSize: 12 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,59,0.3)' }, menu: { maxHeight: '80%', width: '100%', maxWidth: 560, alignSelf: 'center', borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: night?.inset ?? '#F1F5FC', paddingHorizontal: 16 },
  handle: { width: 34, height: 4, borderRadius: 2, backgroundColor: night?.border ?? '#B7CDEA', alignSelf: 'center', marginTop: 10 },
  menuHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 16 }, menuAccent: { width: 5, height: 22, borderRadius: 3, backgroundColor: Brand.blue }, menuTitle: { fontSize: 20, lineHeight: 27, fontWeight: '700', color: night?.ink ?? '#243E60' },
  menuPreviewCard: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 16, backgroundColor: night?.border ?? '#E2ECFC', marginBottom: 12 }, menuAuthor: { fontSize: 12, lineHeight: 20, fontWeight: '600', color: night?.muted ?? '#365A87' }, menuPreview: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#4D6380' },
  menuBody: { gap: 10, paddingBottom: 12 }, actionGroup: { backgroundColor: night?.surface ?? '#FFFFFF', borderRadius: 18, paddingHorizontal: 12 },
  menuAction: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 11, paddingVertical: 8 }, menuIcon: { width: 34, height: 34, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, menuLabel: { fontSize: 15, lineHeight: 23, fontWeight: '500', color: night?.ink ?? '#293E57' }, menuHint: { marginLeft: 'auto', fontSize: 11, lineHeight: 18, color: night?.muted ?? '#77869C' },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: night?.surface ?? '#FFFFFF' }, cancelLabel: { fontSize: 14, lineHeight: 22, color: night?.muted ?? '#61738E' }, reportMark: { borderWidth: 1.5, borderColor: night?.border ?? '#C76B51', width: 17, height: 17, borderRadius: 6, textAlign: 'center', fontSize: 12, fontWeight: '700', lineHeight: 15, color: night?.danger ?? '#B75D45' },
  disabled: { opacity: 0.4 },
  pendingAction: { opacity: 0.55 },
}));
