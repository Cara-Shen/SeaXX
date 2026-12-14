import { useEffect, useState } from 'react';
import { useColorScheme, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Brand, byScheme } from '@/constants/brand';
import { mentionRepository, type MentionPerson } from '@/data/mention-repository';
import { useDebouncedValue } from '@/hooks/use-content';
import { activeMention, type MentionToken } from '@/utils/body-mentions';
import type { BodyReference } from '@/utils/body-references';
import { startFocusedRequest } from '@/utils/focused-request';
import { ThemedText } from './themed-text';
import { UserAvatar } from './user-avatar';

export function MentionSuggestions({ body, references, selection, service, disabled, onChoose, onVisibilityChange, notify = true }: {
  body: string; references: BodyReference[]; selection: { start: number; end: number };
  service: { phase: 'loading' | 'ready' | 'missing' | 'error'; retry: () => void }; disabled: boolean;
  onChoose: (person: MentionPerson, token: MentionToken) => void;
  onVisibilityChange?: (visible: boolean) => void;
  notify?: boolean;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const token = activeMention(body, references, selection);
  const key = token ? `${token.start}:${token.end}:${token.query}` : '';
  const prefix = token?.query ?? '';
  const query = useDebouncedValue(key);
  const [result, setResult] = useState<{ key: string; people: MentionPerson[]; phase: 'loading' | 'ready' | 'error' }>({ key: '', people: [], phase: 'loading' });
  const [revision, setRevision] = useState(0);
  const [dismissed, setDismissed] = useState('');
  useEffect(() => {
    void revision;
    if (!key || key !== query || service.phase !== 'ready' || disabled || key === dismissed) return;
    return startFocusedRequest(() => mentionRepository.candidates(prefix), {
      onStart: () => setResult({ key, people: [], phase: 'loading' }), onData: people => setResult({ key, people, phase: 'ready' }),
      onError: () => setResult({ key, people: [], phase: 'error' }), onSettled: () => {},
    });
  }, [key, query, prefix, service.phase, disabled, revision, dismissed]);
  const visible = Boolean(token && key && dismissed !== key && !disabled && service.phase !== 'missing');
  useEffect(() => { onVisibilityChange?.(visible); return () => onVisibilityChange?.(false); }, [visible, onVisibilityChange]);
  if (!visible || !token) return null;
  const people = result.key === key && key === query ? result.people : [];
  const failed = service.phase === 'error' || (key === query && result.key === key && result.phase === 'error');
  const loading = service.phase === 'loading' || key !== query || result.key !== key || result.phase === 'loading';
  return <View style={styles.root}>
    <View style={styles.heading}><ThemedText style={styles.title}>选择 @ 用户</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="收起用户候选" onPress={() => setDismissed(key)} style={styles.close}><ThemedText style={styles.closeText}>收起</ThemedText></Pressable></View>
    {failed ? <Pressable accessibilityRole="button" accessibilityLabel="重试用户候选" onPress={() => { if (service.phase === 'error') service.retry(); else setRevision(value => value + 1); }} style={styles.status}><ThemedText style={styles.hint}>查找失败，点击重试；正文仍保留</ThemedText></Pressable>
      : loading ? <View style={styles.status}><ThemedText style={styles.hint}>正在查找用户…</ThemedText></View>
      : !people.length ? <View style={styles.status}><ThemedText style={styles.hint}>没有匹配的用户，试试其他名字</ThemedText></View>
      : <ScrollView keyboardShouldPersistTaps="always" style={styles.people}>{people.map(person => <Pressable key={person.id} accessibilityRole="button" accessibilityLabel={`提及用户：${person.name}`} onPress={() => onChoose(person, token)} style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
        <UserAvatar profileId={person.id} size={34} />
        <View style={styles.identity}><ThemedText numberOfLines={1} style={styles.name}>{person.name}</ThemedText><ThemedText numberOfLines={1} style={styles.hint}>{[person.role, person.region].filter(Boolean).join(' · ') || '社区用户'}</ThemedText></View>
        {person.mutual ? <ThemedText style={styles.mutual}>互关</ThemedText> : null}
      </Pressable>)}</ScrollView>}
    <ThemedText style={styles.note}>{notify ? '选定后关联主页，发布后发送站内提醒' : '选定后关联主页，仅自己可见时不发送提醒'}</ThemedText>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { backgroundColor: night?.inset ?? Brand.blueTint, borderRadius: 16, paddingHorizontal: 12, paddingBottom: 10, borderWidth: 1, borderColor: night?.border ?? Brand.blueBorder }, heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: night?.ink ?? Brand.ink }, close: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }, closeText: { fontSize: 12, color: night?.link ?? Brand.blueStrong },
  person: { minHeight: 58, flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: night?.border ?? Brand.blueBorder }, identity: { flex: 1, minWidth: 0 }, name: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: night?.ink ?? Brand.ink }, hint: { fontSize: 12, lineHeight: 19, color: night?.muted ?? '#697D83' }, mutual: { fontSize: 11, lineHeight: 18, color: night?.link ?? Brand.blueStrong },
  status: { minHeight: 44, justifyContent: 'center' }, note: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#697D83', paddingTop: 4 }, pressed: { opacity: 0.6 },
  people: { maxHeight: 174, flexShrink: 1 },
}));
