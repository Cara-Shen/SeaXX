import { Brand, byScheme, Night } from '@/constants/brand';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, Animated, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from './themed-text';
import { UserAvatar } from './user-avatar';
import { SocialIcon } from './social-icon';
import { chatPreview } from '@/utils/chat-content';
import { claimsConversationSwipe, conversationSwipeOffset, settlesConversationSwipe, type ConversationEntry } from '@/utils/conversation-inbox';

export function ConversationRow({ entry, expanded, disabled, onExpand, onOpen, onPin, onDelete }: {
  entry: ConversationEntry; expanded: boolean; disabled: boolean;
  onExpand: (open: boolean) => void; onOpen: () => void; onPin: () => void; onDelete: () => void;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [offset] = useState(() => new Animated.Value(0));
  const start = useRef(0), dragged = useRef(false), dragging = useRef(false);
  const latest = useRef({ expanded, disabled, onExpand });
  useEffect(() => { latest.current = { expanded, disabled, onExpand }; }, [expanded, disabled, onExpand]);
  useEffect(() => {
    if (dragging.current) return;
    Animated.spring(offset, { toValue: expanded ? -152 : 0, useNativeDriver: Platform.OS !== 'web', overshootClamping: true, speed: 28, bounciness: 0 }).start();
  }, [expanded, offset]);
  // PanResponder registers these callbacks; it never invokes them during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => !latest.current.disabled && claimsConversationSwipe(gesture.dx, gesture.dy, gesture.numberActiveTouches),
    onPanResponderGrant: () => { dragging.current = true; offset.stopAnimation(); start.current = latest.current.expanded ? -152 : 0; dragged.current = true; latest.current.onExpand(true); },
    onPanResponderMove: (_, gesture) => { if (gesture.numberActiveTouches === 1) offset.setValue(conversationSwipeOffset(start.current, gesture.dx)); },
    onPanResponderRelease: (_, gesture) => {
      dragging.current = false;
      const target = settlesConversationSwipe(conversationSwipeOffset(start.current, gesture.dx), gesture.vx);
      latest.current.onExpand(target !== 0);
      Animated.spring(offset, { toValue: target, useNativeDriver: Platform.OS !== 'web', overshootClamping: true, speed: 28, bounciness: 0 }).start();
    },
    onPanResponderTerminate: () => { dragging.current = false; latest.current.onExpand(false); Animated.spring(offset, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start(); },
    onPanResponderTerminationRequest: () => true,
  }));
  return <View style={styles.shell}>
    <View style={styles.actions} pointerEvents={expanded && !disabled ? 'auto' : 'none'} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}>
      <Pressable accessible={expanded} disabled={disabled || !expanded} accessibilityRole="button" accessibilityLabel={`${entry.pinned ? '取消置顶' : '置顶'}${entry.name}的会话`} onPress={onPin} style={[styles.action, styles.pin]}>
        <SocialIcon name="pin" size={22} color={Brand.onBlue} /><ThemedText style={[styles.actionLabel, { color: Brand.onBlue }]}>{entry.pinned ? '取消置顶' : '置顶'}</ThemedText>
      </Pressable>
      <Pressable accessible={expanded} disabled={disabled || !expanded} accessibilityRole="button" accessibilityLabel={`删除${entry.name}的会话`} onPress={onDelete} style={[styles.action, styles.remove]}>
        <SocialIcon name="trash" size={22} color="#FFFFFF" /><ThemedText style={styles.actionLabel}>删除</ThemedText>
      </Pressable>
    </View>
    <Animated.View {...responder.panHandlers} style={[styles.front, entry.pinned && styles.pinned, { transform: [{ translateX: offset }], opacity: disabled ? 0.55 : 1 }]}>
      <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={`${entry.name}${entry.kind === 'group' ? '活动群' : '的聊天'}，${entry.unread}条未读${entry.pinned ? '，已置顶' : ''}`} accessibilityHint="左滑或使用更多按钮管理会话" onLongPress={() => onExpand(true)} onPress={() => {
        if (expanded || dragged.current) { dragged.current = false; onExpand(false); return; }
        onOpen();
      }} style={styles.content}>
        {entry.kind === 'direct' && entry.peer_id ? <UserAvatar profileId={entry.peer_id} size={50} /> : <View style={styles.groupAvatar}><SocialIcon name="comment" color={night?.link ?? Brand.blueStrong} size={25} /></View>}
        <View style={styles.copy}>
          <View style={styles.nameLine}><ThemedText numberOfLines={1} style={styles.name}>{entry.name}</ThemedText><ThemedText style={styles.date}>{new Date(entry.created_at).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}</ThemedText></View>
          <View style={styles.previewLine}>{entry.pinned ? <SocialIcon name="pin" color={night?.muted ?? "#7E9AC0"} size={12} /> : null}<ThemedText numberOfLines={1} style={styles.preview}>{chatPreview(entry.preview)}</ThemedText>{entry.unread > 0 ? <View style={styles.badge}><ThemedText style={styles.badgeText}>{entry.unread > 99 ? '99+' : entry.unread}</ThemedText></View> : null}</View>
        </View>
      </Pressable>
      <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={`管理${entry.name}的会话`} accessibilityState={{ expanded, disabled }} onPress={() => onExpand(!expanded)} style={styles.more}><SocialIcon name="more" size={20} color={night?.muted ?? "#8998AE"} /></Pressable>
    </Animated.View>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  shell: { overflow: 'hidden', borderRadius: 15, backgroundColor: night?.inset ?? '#F0F5FF' },
  actions: { position: 'absolute', right: 0, top: 0, bottom: 0, flexDirection: 'row', width: 152 },
  action: { width: 76, alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 88 },
  pin: { backgroundColor: Brand.blue }, remove: { backgroundColor: '#DF5658' },
  actionLabel: { fontSize: 12, lineHeight: 18, color: '#FFFFFF', fontWeight: '600' },
  front: { flexDirection: 'row', alignItems: 'center', backgroundColor: night?.surface ?? '#FFFFFF', ...({ touchAction: 'pan-y' } as object) }, // web-only CSS, untyped in RN
  pinned: { backgroundColor: night?.inset ?? Brand.blueTint },
  content: { flex: 1, minWidth: 0, minHeight: 88, paddingLeft: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  groupAvatar: { width: 50, height: 50, borderRadius: 17, backgroundColor: night?.border ?? '#E1ECFF', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 6 }, nameLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '600' }, date: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#8190A5' },
  previewLine: { flexDirection: 'row', alignItems: 'center', gap: 6 }, preview: { flex: 1, fontSize: 13, lineHeight: 20, color: night?.muted ?? '#718099' },
  more: { width: 44, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' }, badgeText: { color: Brand.onBlue, fontSize: 11, lineHeight: 16 },
}));
