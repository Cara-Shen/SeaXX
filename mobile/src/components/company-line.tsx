import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';
import { companyRepository } from '@/data/company-repository';
import { ThemedText } from './themed-text';
import { useAuth } from '@/auth/auth-context';
import { startFocusedRequest } from '@/utils/focused-request';

export function CompanyLine({ profileId }: { profileId: string }) {
  const { session } = useAuth();
  return <CompanyContent key={`${session?.user.id ?? 'guest'}:${profileId}`} profileId={profileId} />;
}
function CompanyContent({ profileId }: { profileId: string }) {
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(() => companyRepository.get(profileId), {
      onStart: () => { setName(''); setError(false); },
      onData: result => setName(result.name), onError: () => setError(true), onSettled: () => {},
    });
  }, [profileId, revision]));
  if (error) return <Pressable accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setRevision(value => value + 1)}><ThemedText type="small" themeColor="textSecondary">公司资料加载失败 · 重试</ThemedText></Pressable>;
  return name ? <ThemedText type="small" themeColor="textSecondary">{name} · 个人填写</ThemedText> : null;
}
