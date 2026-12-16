import { byScheme, Night } from '@/constants/brand';
import { ReportReasons, reportText } from './report-reasons';
import { uuid } from 'expo-modules-core';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { postReportRepository } from '@/data/post-report-repository';
import { commentReportRepository } from '@/data/comment-discussion-repository';
import { createPostReportIntent, postReportsUnavailable, postReportStatusLabels, type PostReportReceipt } from '@/utils/post-report';
import { createInteractionGate } from '@/utils/post-interactions';
import { startFocusedRequest } from '@/utils/focused-request';
import { PrimaryButton } from './product-ui';
import { ThemedText } from './themed-text';

export function PostReportPanel({ visible, subject, postId, ownerId, onClose, commentId, onConfirmed }: {
  subject?: string; visible: boolean; postId: string; ownerId: string; onClose: () => void; commentId?: string; onConfirmed?: () => void;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const targetLabel = commentId ? '评论' : '帖子';
  const [category, setCategory] = useState('');
  const [supplement, setSupplement] = useState('');
  const reason = reportText(category, supplement);
  const count = Array.from(reason).length;
  const [intent] = useState(() => createPostReportIntent(() => uuid.v4()));
  const [actions] = useState(createInteractionGate);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<PostReportReceipt | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [service, setService] = useState<'checking' | 'ready' | 'missing' | 'error'>('checking');
  const [revision, setRevision] = useState(0);
  const pendingNotice = useRef(false);
  const afterDismiss = () => { if (pendingNotice.current) { pendingNotice.current = false; onConfirmed?.(); } };
  useEffect(() => () => { pendingNotice.current = false; }, []);
  useEffect(() => { actions.activate(); return () => actions.deactivate(); }, [actions]);
  useEffect(() => {
    void revision;
    if (!visible) return;
    return startFocusedRequest(() => commentId ? commentReportRepository.enabled() : postReportRepository.enabled(), {
      onStart: () => setService('checking'),
      onData: value => setService(value ? 'ready' : 'missing'),
      onError: () => setService('error'), onSettled: () => {},
    });
  }, [visible, revision, commentId]);

  const close = () => { if (!actions.busy) onClose(); };
  const attempt = async (readOnly = false) => {
    if (actions.busy || receipt || service !== 'ready') return;
    let captured;
    try { captured = readOnly ? intent.pending : intent.capture(reason); }
    catch (failure) { setMessage(failure instanceof Error ? failure.message : '请填写举报原因。'); return; }
    if (!captured) return;
    await actions.run(() => commentId
      ? readOnly ? commentReportRepository.read(ownerId, postId, commentId, captured) : commentReportRepository.submit(ownerId, postId, commentId, captured)
      : readOnly ? postReportRepository.read(ownerId, postId, captured) : postReportRepository.submit(ownerId, postId, captured), {
      onStart: () => { setBusy(true); setMessage(null); },
      onSuccess: result => {
        if (!result) { setMessage('暂未查到本次举报。你可以重试同一次提交，不会新建编号。'); return; }
        setReceipt(result);
        if (onConfirmed) {
          pendingNotice.current = true; onClose();
          // Android does not provide onDismiss. iOS/Web release their modal first.
          if (Platform.OS === 'android') afterDismiss();
        }
      },
      onError: failure => setMessage(failure instanceof Error ? failure.message : '结果尚未确认，原因仍保留。'),
      onSettled: () => setBusy(false),
    });
  };
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={close} onDismiss={afterDismiss}>
    <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={['bottom']} style={styles.panel}>
        <View style={styles.heading}><ThemedText style={styles.title}>举报{targetLabel}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={`关闭${targetLabel}举报`} disabled={busy} onPress={close} style={styles.close}><ThemedText style={styles.cross}>×</ThemedText></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {receipt ? <>
            <ThemedText accessibilityLiveRegion="polite" type="smallBold" themeColor="primary">举报已提交。{postReportStatusLabels[receipt.status]}。</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">回执：{receipt.id}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">可在设置的「我的举报」查看审核结果。</ThemedText>
            <PrimaryButton label="完成" onPress={close} />
          </> : <>
            <ThemedText type="small" themeColor="textSecondary">请说明具体问题。举报原因会交给管理员审核。</ThemedText>
            {subject ? <ThemedText type="smallBold" numberOfLines={2}>{subject}</ThemedText> : null}
            <ReportReasons value={category} onChange={setCategory} disabled={busy || !!intent.pending} />
            <TextInput accessibilityLabel={`${targetLabel}举报原因`} value={supplement} editable={!busy && !intent.pending} onChangeText={setSupplement} multiline placeholder="补充说明，如发生了什么…" placeholderTextColor={night?.muted ?? "#9299A3"} style={styles.input} />
            <ThemedText type="small" themeColor="textSecondary">{count}/500 · {!reason ? '请选择原因或填写说明' : count > 500 ? '请精简至 500 字以内' : '请勿填写密码或验证码'}</ThemedText>
            {service === 'checking' ? <ThemedText type="small">正在检查举报服务…</ThemedText> : service === 'missing' ? <ThemedText type="small" themeColor="textSecondary">{commentId ? '评论举报尚待启用，暂时不能提交。' : postReportsUnavailable}</ThemedText> : service === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="重试举报服务检查" onPress={() => setRevision(value => value + 1)} style={styles.action}><ThemedText type="small" themeColor="primary">检查失败，点此重试</ThemedText></Pressable> : null}
            {message ? <ThemedText type="small" themeColor="error" accessibilityLiveRegion="polite">{message}</ThemedText> : null}
            <PrimaryButton label={busy ? '正在核对…' : intent.pending ? '重试本次举报' : '提交举报'} disabled={busy || service !== 'ready' || !reason || count > 500} onPress={() => { void attempt(); }} />
            {intent.pending ? <Pressable accessibilityRole="button" accessibilityLabel={`核对${targetLabel}举报结果`} disabled={busy || service !== 'ready'} onPress={() => { void attempt(true); }} style={styles.action}><ThemedText themeColor="primary">核对提交结果</ThemedText></Pressable> : null}
            <ThemedText type="small" themeColor="textSecondary">关闭只收起面板，不撤销举报。本次输入仅在当前帖子页面保留，离开页面后不保证保留。</ThemedText>
          </>}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}
const sheets = byScheme(night => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,59,0.22)' },
  panel: { width: '100%', maxWidth: 560, maxHeight: '85%', alignSelf: 'center', backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18 },
  heading: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, lineHeight: 25, fontWeight: '600' }, close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, cross: { fontSize: 26 },
  content: { gap: 12, paddingBottom: 16 }, input: { minHeight: 120, maxHeight: 180, borderRadius: 14, padding: 14, backgroundColor: night?.inset ?? '#F5F6F8', fontSize: 15, lineHeight: 23, textAlignVertical: 'top', color: night?.ink ?? '#20252D' },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
}));
