import { useEffect, useState } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { Brand, byScheme } from '@/constants/brand';
import { discoveryRepository } from '@/data/discovery-repository';
import { activeTagQuery, recommendTags, type TagCandidate } from '@/utils/tag-recommendations';
import { bodyTagSource, type BodyReference } from '@/utils/body-references';
import { tagKey } from '@/utils/topic-tags';
import { bodyTagRanges } from '@/utils/body-tags';
import { ThemedText } from './themed-text';

export function TagSuggestions({ title, body, references = [], tags, cursor, disabled, onChoose }: {
  title: string; body: string; references?: BodyReference[]; tags: TagCandidate[]; cursor: number;
  disabled: boolean; onChoose: (tag: TagCandidate) => void;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [expanded, setExpanded] = useState(true);
  const [dismissedToken, setDismissedToken] = useState<string | null>(null);
  const [search, setSearch] = useState<{ query: string; rows: TagCandidate[]; phase: 'loading' | 'ready' | 'error' } | null>(null);
  const [revision, setRevision] = useState(0);
  const source = bodyTagSource(body, references);
  const active = activeTagQuery(source, cursor);
  const query = active?.query ?? null;
  const token = active ? `${active.start}:${active.query}` : null;
  const visible = expanded || (active !== null && dismissedToken !== token);
  useEffect(() => {
    if (disabled || !query || !visible) return;
    let live = true;
    const timer = setTimeout(() => {
      setSearch({ query, rows: [], phase: 'loading' });
      void discoveryRepository.searchTags(query).then(rows => { if (live) setSearch({ query, rows, phase: 'ready' }); })
        .catch(() => { if (live) setSearch({ query, rows: [], phase: 'error' }); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [disabled, query, revision, visible]);
  const selected = new Set(bodyTagRanges(source, tags.map(tag => tag.label)).filter(range => !active || range.start !== active.start).map(range => tagKey(range.label)));
  const matches = query ? [...tags, ...(search?.query === query ? search.rows : [])].filter(tag => !tag.labelUnavailable && tag.isActive !== false && tagKey(tag.label).startsWith(tagKey(query)))
    : recommendTags({ title, body, tags, references });
  const choices = matches.filter((tag, index, all) => !selected.has(tagKey(tag.label)) && all.findIndex(other => tagKey(other.label) === tagKey(tag.label)) === index).slice(0, 5);
  return <View style={styles.root}>
    <Pressable accessibilityRole="button" accessibilityLabel={visible ? '收起推荐标签' : '展开推荐标签'} accessibilityState={{ expanded: visible, disabled }} disabled={disabled} onPress={() => { setExpanded(!visible); setDismissedToken(visible ? token : null); }} style={styles.heading}>
      <View style={styles.headingLeft}><View style={styles.accent} /><ThemedText style={styles.title}>{query ? '匹配标签' : '推荐标签'}</ThemedText></View>
      <ThemedText style={styles.action}>{visible ? '收起' : '展开'}</ThemedText>
    </Pressable>
    {visible ? <>
      {choices.length ? <View style={styles.choices}>{choices.map(tag => <Pressable key={tag.id} accessibilityRole="button" accessibilityLabel={`加入标签 ${tag.label}`} disabled={disabled} onPress={() => onChoose(tag)} style={styles.choice}><ThemedText style={styles.label}>#{tag.label}</ThemedText><ThemedText style={styles.plus}>＋</ThemedText></Pressable>)}</View>
        : <ThemedText style={styles.hint}>{query && search?.query === query && search.phase === 'loading' ? '正在查找标签…' : query ? '暂无匹配，你也可以继续输入自定义标签。' : body.trim() ? '暂时没有相关标签。' : '写下内容后可查看相关标签建议。'}</ThemedText>}
      {query && search?.query === query && search.phase === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="重试标签搜索" disabled={disabled} onPress={() => setRevision(value => value + 1)} style={styles.retry}><ThemedText style={styles.action}>查找失败，点击重试；正文仍保留</ThemedText></Pressable> : null}
      {choices.length ? <ThemedText style={styles.hint}>按内容匹配 · 点击加入，可在正文修改或删除</ThemedText> : null}
    </> : null}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { gap: 5, paddingVertical: 4 }, heading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headingLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 }, accent: { width: 3, height: 14, borderRadius: 2, backgroundColor: Brand.blue },
  title: { fontSize: 14, lineHeight: 22, color: night?.ink ?? Brand.ink, fontWeight: '600' }, action: { fontSize: 12, lineHeight: 20, color: night?.link ?? Brand.blueStrong },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { maxWidth: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: night?.tint ?? Brand.blueSoft, borderRadius: 12 },
  label: { flexShrink: 1, fontSize: 13, lineHeight: 20, color: night?.link ?? Brand.blueStrong }, plus: { color: night?.link ?? Brand.blueStrong, fontSize: 15 },
  hint: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#697D83', paddingVertical: 3 }, retry: { minHeight: 44, justifyContent: 'center' },
}));
