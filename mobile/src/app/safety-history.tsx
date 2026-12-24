import { Brand, Night } from '@/constants/brand';
import { UserAvatar } from '@/components/user-avatar';
import { SocialIcon } from '@/components/social-icon';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useColorScheme, View, Pressable } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { messagingRepository } from '@/data/messaging-repository';
import { moderationRepository, reportKinds } from '@/data/moderation-repository';
import { postReportStatusLabels, type PostReportReceipt } from '@/utils/post-report';

type Row = { avatar?: string | null; account?: string | null; time?: string; reason?: string; subject?: string; id: string; title: string; detail?: string };
export default function SafetyHistory() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { session } = useAuth();
  return <History key={session?.user.id + String(mode)} owner={session?.user.id} blocks={mode === 'blocks'} />;
}
function History({ owner, blocks }: { owner?: string; blocks: boolean }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [selected, select] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [revision, refresh] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    let active = true;
    if (!owner) return;
    setError(''); setRows(null);
    const fetch = async () => blocks
      ? (await moderationRepository.blocks()).map(r => ({ id: r.profile_id, avatar: r.avatar_path, account: r.account_number, title: r.display_name?.trim() || '用户资料不可见' }))
      : (await moderationRepository.receipts()).map(r => ({ id: r.report_id, time: new Date(r.created_at).toLocaleString('zh-CN'), reason: r.reason, subject: r.kind === 'comment' && /^[0-9a-f]{8}$/i.test(r.subject ?? '') ? '原帖信息不可用 · ' + r.subject : r.subject, title: reportKinds[r.kind] ?? '举报', detail: r.status === 'reviewed' ? '已审核' : postReportStatusLabels[r.status as PostReportReceipt['status']] }));
    void fetch().then(items => { if (active) setRows(items); }).catch(() => { if (active) setError('加载失败，请重试。'); });
    return () => { active = false; };
  }, [owner, blocks, revision]));
  const unblock = async (id: string) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await messagingRepository.block(id, false); select(null); refresh(n => n + 1); }
    catch { setError('解除结果未确认，请重新加载。'); }
    finally { lock.current = false; setBusy(false); }
  };
  return <Screen quiet><MobileTopBar title={blocks ? '黑名单' : '我的举报'} onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    {!owner ? <ActionNotice message="请先登录。" /> : error ? <ErrorState message={error} onRetry={() => refresh(n => n + 1)} /> : !rows ? <LoadingState /> : !rows.length ? <EmptyState title={blocks ? '黑名单为空' : '还没有举报记录'} description={blocks ? '在对方主页点右上角的更多操作，即可拉黑。' : '提交举报后，可以在这里查看处理进度。'} /> : <>
      <ThemedText type="small" themeColor="textSecondary">{blocks ? '你看不到对方的帖子、评论和群聊发言。解除拉黑不会自动恢复关注。' : '点开记录，查看举报原因和处理进度。'}</ThemedText>
      <ThemedText type="smallBold">{blocks ? `已拉黑 · ${rows.length} 人` : `举报记录 · ${rows.length} 条`}</ThemedText>
      {rows.map(row =>
        <View key={row.id} style={{ backgroundColor: night?.inset ?? Brand.blueTint, borderRadius: 16, padding: 14, gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={blocks ? `解除拉黑，${row.title}${row.account ? '，' + row.account : ''}` : undefined} disabled={busy} accessibilityState={{ expanded: selected === row.id }} onPress={() => select(selected === row.id ? null : row.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
            <View aria-hidden style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: night?.tint ?? Brand.blueSoft }}>
              {blocks && row.account ? <UserAvatar profileId={row.id} avatarPath={row.avatar ?? ''} size={42} /> : blocks ? <ThemedText type="smallBold" themeColor="primary" numberOfLines={1}>{Array.from(row.title)[0].toUpperCase()}</ThemedText> : <SocialIcon name="drafts" size={20} color={night?.link ?? Brand.blueStrong} />}
            </View>
            <View style={{ flex: 1, gap: 4 }}><ThemedText type="smallBold" numberOfLines={2}>{row.title}{row.subject ? ' · ' + row.subject : ''}</ThemedText>
              {blocks && row.account && <ThemedText type="small" themeColor="textSecondary">账号号码 · {row.account}</ThemedText>}
              {row.reason && selected !== row.id ? <ThemedText type="small" numberOfLines={2}>{row.reason}</ThemedText> : null}
              {row.time && <ThemedText type="small" themeColor="textSecondary">{row.time}</ThemedText>}</View>
            <ThemedText type="smallBold" themeColor="primary">{blocks ? '解除拉黑' : row.detail ?? '查看回执'} {selected === row.id ? '⌃' : '›'}</ThemedText>
          </Pressable>
          {selected === row.id && (blocks ? <>
            <ThemedText type="small">确认将「{row.title}」{row.account ? `（${row.account}）` : ''}移出黑名单？</ThemedText>
            <PrimaryButton label="确认解除拉黑" disabled={busy} onPress={() => void unblock(row.id)} />
            <Pressable disabled={busy} onPress={() => select(null)} style={{ padding: 12, alignItems: 'center' }}><ThemedText>取消</ThemedText></Pressable>
          </> : <>
            <ThemedText type="smallBold">举报对象</ThemedText>
            <ThemedText type="small">{row.title}{row.subject ? ' · ' + row.subject : ' · 暂无对象信息'}</ThemedText>
            <ThemedText type="smallBold">举报原因</ThemedText><ThemedText type="small">{row.reason || '这条回执暂未提供原因。'}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">回执编号 · {row.id}</ThemedText>
          </>)}
        </View>)}
    </>}
  </Screen>;
}
