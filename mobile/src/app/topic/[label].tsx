import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, ErrorState, LoadingState, MobileTopBar } from '@/components/product-ui';
import { HomeFeedCard } from '@/components/home-feed-card';
import { useAuth } from '@/auth/auth-context';
import { useHomeLikes } from '@/hooks/use-home-likes';
import { useTopicPosts } from '@/hooks/use-content';
import { TopicSummary } from '@/components/discovery-topics';

export default function Topic() {
  const { label = '' } = useLocalSearchParams<{ label: string }>();
  const { session } = useAuth();
  return <TopicContent key={`${session?.user.id ?? 'guest'}:${label}`} label={label} accountId={session?.user.id} />;
}
function TopicContent({ label, accountId }: { label: string; accountId?: string }) {
  const { data, isLoading, error, retry } = useTopicPosts(label);
  const likes = useHomeLikes(data, accountId);
  return <SafeAreaView style={styles.root}>
    <MobileTopBar title={`#${label}`} onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/'); }} />
    <ScrollView contentContainerStyle={styles.content}>
      <TopicSummary label={label} />
      {likes.error && data?.length ? <ErrorState message={likes.error} onRetry={likes.retry} /> : null}
      {error ? <ErrorState compact={Boolean(data)} message={error} onRetry={retry} /> : null}
      {isLoading ? <LoadingState label="正在读取话题…" variant="list" /> : !data?.length && !error ? <EmptyState title="还没有相关帖子" description="发布时在正文加入这个标签，即可参与话题。" />
        : data?.map(post => <HomeFeedCard key={post.id} post={post} like={likes.states.get(post.id)} likePending={likes.pendingId === post.id}
          likeDisabled={Boolean(accountId) && (!likes.ready || Boolean(likes.pendingId) || !likes.states.has(post.id))} onLike={() => { void likes.toggle(post.id); }} />)}
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F7F8FA' }, content: { padding: 12, gap: 12 } });
