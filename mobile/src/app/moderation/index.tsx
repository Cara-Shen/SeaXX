import { Night } from '@/constants/brand';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useColorScheme, Pressable, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, ErrorState, LoadingState, MobileTopBar, PrimaryButton, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { adminRepository } from '@/data/admin-repository';
import { reportKinds } from '@/data/moderation-repository';
import { useModerationRead } from '@/hooks/use-moderation-read';
import { reviewAge } from '@/utils/moderation-review';

export default function ReviewQueue() {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const { session } = useAuth();
  const owner = session?.user.id;
  const queue = useModerationRead(adminRepository.queue, owner);
  const suspended = useModerationRead(adminRepository.suspended, owner);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
  return <Screen quiet><MobileTopBar title="举报处理" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    {!owner ? <ActionNotice message="请先登录管理员账号。" /> : <>
      {queue.error ? <ErrorState message={queue.error} onRetry={queue.retry} /> : !queue.data ? <LoadingState /> : queue.data.length === 0 ? <ThemedText>当前没有待处理举报。</ThemedText> : queue.data.map(row => {
        const age = reviewAge(row.first_at, now);
        return <Pressable key={row.kind + row.target} accessibilityRole="button" onPress={() => router.push({ pathname: '/moderation/detail', params: { kind: row.kind, id: row.target } })} style={{ minHeight: 64, paddingVertical: 10, gap: 4 }}>
          <ThemedText>{reportKinds[row.kind]} · {row.author ?? '未指定被举报人'}</ThemedText>
          {!!row.summary && <ThemedText numberOfLines={2}>{row.summary}</ThemedText>}
          <ThemedText type="small" style={age.urgent ? { color: night?.danger ?? '#AC3939' } : undefined}>{row.reports} 条举报 · {age.label}</ThemedText>
        </Pressable>;
      })}
      {suspended.error ? <ErrorState message={suspended.error} onRetry={suspended.retry} /> : !!suspended.data?.length && <View style={{ gap: 8 }}><ThemedText>已暂停账号</ThemedText>
        {suspended.data.map(row => <PrimaryButton key={row.profile_id} label={'恢复账号 · ' + row.display_name} onPress={() => router.push({ pathname: '/moderation/detail', params: { kind: 'restore', id: row.profile_id } })} />)}</View>}
    </>}
  </Screen>;
}
