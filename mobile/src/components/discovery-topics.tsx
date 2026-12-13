import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { discoveryRepository, type TopicMetrics } from '@/data/discovery-repository';
import type { PopularTopic } from '@/utils/discovery-metrics';
import { startFocusedRequest } from '@/utils/focused-request';
import { Brand } from '@/constants/brand';
import { ErrorState, LoadingState } from './product-ui';
import { ThemedText } from './themed-text';

export function DiscoveryTopics() {
  'use no memo';
  const [topics, setTopics] = useState<PopularTopic[] | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(discoveryRepository.popularTopics, {
      onStart: () => setPhase('loading'),
      onData: rows => { setTopics(rows); setPhase(rows === null ? 'missing' : 'ready'); },
      onError: () => { setTopics(null); setPhase('error'); }, onSettled() {},
    });
  }, [revision]));
  return <View style={styles.root}>
    <View style={styles.heading}><ThemedText style={styles.title}>热门话题</ThemedText><ThemedText style={styles.caption}>近 7 天</ThemedText></View>
    {phase === 'loading' ? <LoadingState label="正在读取热门话题…" /> : phase === 'error' ? <ErrorState compact message="热门话题暂时无法加载" onRetry={() => setRevision(value => value + 1)} />
      : phase === 'missing' ? <ThemedText style={styles.caption}>话题统计尚未启用，仍可正常搜索。</ThemedText>
      : !topics?.length ? <ThemedText style={styles.caption}>还没有近期讨论，试试搜索你关心的内容。</ThemedText>
      : topics.map((topic, index) => <Pressable key={topic.label} accessibilityRole="link" accessibilityLabel={`话题${topic.label}，近7天${topic.posts}篇讨论`} onPress={() => router.push({ pathname: '/topic/[label]', params: { label: topic.label } })} style={styles.topic}>
        <ThemedText style={[styles.rank, index < 3 && styles.leading]}>{String(index + 1).padStart(2, '0')}</ThemedText>
        <View style={styles.topicText}><ThemedText numberOfLines={1} style={styles.label}>#{topic.label}</ThemedText><ThemedText style={styles.caption}>{topic.posts} 篇讨论 · {topic.authors} 位作者</ThemedText></View>
        <ThemedText style={styles.arrow}>›</ThemedText>
      </Pressable>)}
  </View>;
}
export function TopicSummary({ label }: { label: string }) {
  'use no memo';
  const [metrics, setMetrics] = useState<TopicMetrics | null>(null);
  const [phase, setPhase] = useState('loading');
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(() => discoveryRepository.topicMetrics(label), {
      onStart: () => { setMetrics(null); setPhase('loading'); },
      onData: data => { setMetrics(data); setPhase(data === null ? 'missing' : 'ready'); },
      onError: () => setPhase('error'), onSettled() {},
    });
  }, [label, revision]));
  if (phase === 'loading') return <LoadingState label="正在读取话题统计…" />;
  if (phase === 'error') return <ErrorState compact message="话题统计暂不可用" onRetry={() => setRevision(value => value + 1)} />;
  if (!metrics) return <ThemedText style={styles.caption}>相关帖子 · 按最新发布</ThemedText>;
  return <View style={styles.summary}><ThemedText style={styles.summaryTitle}>{metrics.posts} 篇讨论</ThemedText><ThemedText style={styles.caption}>近 7 天 {metrics.recentPosts} 篇 · {metrics.recentAuthors} 位作者参与</ThemedText><ThemedText style={styles.caption}>按最新发布 · 统计不含已标记的示例与测试内容</ThemedText></View>;
}
const styles = StyleSheet.create({
  root: { marginTop: 24, gap: 6 }, heading: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  topic: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EAF0F1' },
  rank: { fontSize: 13, lineHeight: 22, fontWeight: '600', color: '#83979C', width: 23 }, leading: { color: Brand.blueStrong }, topicText: { flex: 1, gap: 2 },
  label: { fontSize: 14, lineHeight: 22, color: Brand.blueStrong }, caption: { fontSize: 12, lineHeight: 20, color: '#697D83' }, arrow: { fontSize: 22, color: '#83979C' },
  summary: { backgroundColor: Brand.blueSoft, padding: 16, borderRadius: 16, gap: 4 }, summaryTitle: { fontSize: 20, lineHeight: 28, fontWeight: '600', color: Brand.ink },
});
