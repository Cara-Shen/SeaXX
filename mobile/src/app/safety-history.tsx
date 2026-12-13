import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { messagingRepository } from '@/data/messaging-repository';
import { moderationRepository, reportKinds } from '@/data/moderation-repository';
import { postReportStatusLabels, type PostReportReceipt } from '@/utils/post-report';

type Row = { id: string; title: string; detail?: string };
export default function SafetyHistory() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { session } = useAuth();
  return <History key={session?.user.id + String(mode)} owner={session?.user.id} blocks={mode === 'blocks'} />;
}
function History({ owner, blocks }: { owner?: string; blocks: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [revision, refresh] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    let active = true;
    if (!owner) return;
    setError(''); setRows(null);
    const fetch = async () => blocks
      ? (await moderationRepository.blocks()).map(r => ({ id: r.profile_id, title: r.display_name }))
      : (await moderationRepository.receipts()).map(r => ({ id: r.report_id, title: reportKinds[r.kind] ?? '举报', detail: postReportStatusLabels[r.status as PostReportReceipt['status']] }));
    void fetch().then(items => { if (active) setRows(items); }).catch(() => { if (active) setError('加载失败，请重试。'); });
    return () => { active = false; };
  }, [owner, blocks, revision]));
  const unblock = async (id: string) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await messagingRepository.block(id, false); refresh(n => n + 1); }
    catch { setError('解除结果未确认，请重新加载。'); }
    finally { lock.current = false; setBusy(false); }
  };
  return <Screen quiet><MobileTopBar title={blocks ? '黑名单' : '我的举报'} onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    {!owner ? <ActionNotice message="请先登录。" /> : error ? <ErrorState message={error} onRetry={() => refresh(n => n + 1)} /> : !rows ? <LoadingState /> : !rows.length ? <EmptyState title={blocks ? '黑名单为空' : '还没有举报记录'} description="" /> : rows.map(row =>
      <View key={row.id} style={{ paddingVertical: 8, gap: 6 }}><ThemedText>{row.title}</ThemedText>{row.detail && <ThemedText type="small">{row.detail}</ThemedText>}
        {blocks && <PrimaryButton label="解除拉黑" disabled={busy} onPress={() => void unblock(row.id)} />}</View>)}
  </Screen>;
}
