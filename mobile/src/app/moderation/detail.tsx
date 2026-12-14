import { Night } from '@/constants/brand';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useColorScheme, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, ContentImage, ErrorState, Field, LoadingState, MobileTopBar, PrimaryButton, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { adminRepository, type Action } from '@/data/admin-repository';
import { useModerationRead } from '@/hooks/use-moderation-read';
import { reviewChoices } from '@/utils/moderation-review';
import { postReportStatusLabels, type PostReportReceipt } from '@/utils/post-report';

function EvidencePhoto({ path, direct, owner }: { path: string; direct?: boolean; owner: string }) {
  const fetch = useCallback(() => adminRepository.photo(direct ? 'direct-message-images' : 'post-media', path), [direct, path]);
  const photo = useModerationRead(fetch, owner);
  return photo.error ? <ErrorState compact message="图片加载失败。" onRetry={photo.retry} /> : photo.data
    ? <View style={{ height: 200 }}><ContentImage uri={photo.data} label="举报涉及的图片" contentFit="contain" cachePolicy="none" onRetry={photo.retry} /></View> : <LoadingState />;
}
export default function ReviewDetail() {
  const { session } = useAuth();
  const { id, kind } = useLocalSearchParams<{ id: string; kind: string }>();
  return <Detail key={session?.user.id + kind + id} owner={session?.user.id} id={id} kind={kind} />;
}
function Detail({ id, kind, owner }: { id: string; kind: string; owner?: string }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const restore = kind === 'restore';
  const fetch = useCallback(async () => restore
    ? (await adminRepository.suspended()).find(p => p.profile_id === id) ?? null : adminRepository.detail(kind, id), [kind, id, restore]);
  const result = useModerationRead(fetch, owner);
  const [note, setNote] = useState('');
  const [choice, setChoice] = useState<{ action: Action; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const back = () => router.canGoBack() ? router.back() : router.replace('/moderation');
  const confirm = async () => {
    if (!choice || locked.current) return;
    locked.current = true; setBusy(true); setError('');
    try {
      if (restore) await adminRepository.restore(id, note);
      else await adminRepository.resolve(kind, id, choice.action, note);
      back();
    } catch { setError('处理结果未确认，请重试。'); }
    finally { locked.current = false; setBusy(false); }
  };
  const detail = result.data && 'reasons' in result.data ? result.data : null;
  const choices = restore ? [{ action: 'restore' as const, label: '恢复账号' }] : detail ? reviewChoices(kind, detail.can_suspend) : [];
  return <Screen quiet keyboardShouldPersistTaps="handled"><MobileTopBar title={restore ? '恢复账号' : '举报详情'} onBack={() => { if (!locked.current) back(); }} />
    {!owner ? <ActionNotice message="请先登录管理员账号。" /> : result.error ? <ErrorState message={result.error} onRetry={result.retry} /> : result.data === undefined ? <LoadingState /> : !result.data ? <ThemedText>这条记录已不可处理。</ThemedText> : <>
      <ThemedText>{'display_name' in result.data ? result.data.display_name : detail?.author ?? '未指定被举报人'}</ThemedText>
      {detail && <><ThemedText>{detail.content}</ThemedText>
        {detail.images?.map(path => <EvidencePhoto key={path} path={path} owner={owner} />)}
        {detail.context?.map((row, i) => <View key={i} style={{ padding: 8, backgroundColor: row.target ? night?.tint ?? '#DEF4F6' : night?.inset ?? '#F5F6F7' }}>
          {row.target && <ThemedText type="small">被举报的消息</ThemedText>}
          {row.body.startsWith('seaxx://dm-image/') ? <EvidencePhoto direct path={row.body.slice('seaxx://dm-image/'.length)} owner={owner} /> : <ThemedText>{row.body}</ThemedText>}
        </View>)}
        {detail.reasons.map((r, i) => <ThemedText key={i}>{postReportStatusLabels[r.status as PostReportReceipt['status']]} · {r.reason}</ThemedText>)}
        {typeof detail.prior_actions === 'number' && <ThemedText type="small">历史处理 {detail.prior_actions} 次</ThemedText>}
      </>}
      <Field label="备注（可选）" multiline maxLength={1000} value={note} onChangeText={setNote} editable={!busy} />
      {choice ? <><ThemedText>确认「{choice.label}」？</ThemedText><PrimaryButton label="确认执行" disabled={busy} busy={busy} onPress={confirm} /><PrimaryButton label="返回选择" disabled={busy} onPress={() => setChoice(null)} /></>
        : choices.map(item => <PrimaryButton key={item.action} label={item.label} onPress={() => setChoice(item)} />)}
      {!!error && <ActionNotice message={error} />}
    </>}
  </Screen>;
}
