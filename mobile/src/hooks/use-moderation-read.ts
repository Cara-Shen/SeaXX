import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export function useModerationRead<T>(read: () => Promise<T>, owner?: string) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ owner: string; data?: T; error?: string } | null>(null);
  useFocusEffect(useCallback(() => {
    void revision;
    let active = true;
    setResult(null);
    if (owner) void read().then(data => {
      if (active) setResult({ owner, data });
    }).catch(() => { if (active) setResult({ owner, error: '读取失败，请重试。' }); });
    return () => { active = false; };
  }, [read, owner, revision]));
  const current = owner && result?.owner === owner ? result : null;
  return { data: current?.data, error: current?.error, retry: () => setRevision(v => v + 1) };
}
