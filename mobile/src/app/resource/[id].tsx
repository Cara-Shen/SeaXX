import { Brand, Night } from '@/constants/brand';
import { router, useLocalSearchParams } from 'expo-router';
import { useColorScheme, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, LoadingState, MobileTopBar, SectionHeader } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-content';
import { useTheme } from '@/hooks/use-theme';

export default function ResourceDetailScreen() {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: resource, isLoading, error, retry } = useResource(id);
  const theme = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: theme.backgroundElement }]}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <MobileTopBar title="详情" onBack={() => router.back()} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {isLoading ? <LoadingState label="正在加载…" /> : null}
          {error ? <ErrorState message={error} onRetry={retry} /> : null}
          {!isLoading && !error && !resource ? <EmptyState title="没有找到这条资料" description="它可能尚未公开或已停止展示。" /> : null}

          {resource ? (
            <>
              <View style={[styles.hero, { backgroundColor: night?.inset ?? '#F5F9FF', borderColor: theme.border }]}>
                <View style={[styles.heroShape, { backgroundColor: theme.primarySoft }]} />
                <View style={styles.heroTop}>
                  <View style={[styles.emblem, { backgroundColor: theme.primary }]}>
                    <ThemedText style={styles.emblemText}>{resource.kind.slice(0, 1)}</ThemedText>
                  </View>
                  <View style={[styles.kindPill, { backgroundColor: theme.primarySoft }]}>
                    <ThemedText type="smallBold" themeColor="primary">{resource.kind}</ThemedText>
                  </View>
                </View>
                <ThemedText style={styles.title}>{resource.name}</ThemedText>
                <View style={styles.locationRow}>
                  <View style={[styles.locationDot, { backgroundColor: theme.accent }]} />
                  <ThemedText type="small" themeColor="textSecondary">{resource.location}</ThemedText>
                </View>
              </View>

              <ThemedText style={styles.summary}>{resource.summary}</ThemedText>

              <View style={styles.tags}>
                {resource.tags.map((tag) => (
                  <View key={tag} style={[styles.tag, { backgroundColor: night?.inset ?? '#F4F6F9' }]}>
                    <ThemedText type="small" themeColor="textSecondary">{tag}</ThemedText>
                  </View>
                ))}
              </View>

              <View style={[styles.divider, { backgroundColor: theme.background }]} />

              <SectionHeader title="资料说明" />
              <View style={[styles.notice, { backgroundColor: night?.inset ?? '#FAFBFD', borderColor: theme.border }]}>
                <ThemedText type="small" themeColor="textSecondary">平台展示公开资料和用户贡献内容，不代表验证、背书或安全保证。合作前请自行核实。</ThemedText>
              </View>

              <SectionHeader title="相关内容" />
              <ThemedText type="small" themeColor="textSecondary">提及这条资料的帖子会显示在这里。</ThemedText>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeArea: { flex: 1 },
  content: { padding: 18, paddingBottom: 48, gap: 20 },
  hero: { borderWidth: 1, borderRadius: 26, padding: 18, gap: 14, overflow: 'hidden' },
  heroShape: { position: 'absolute', width: 120, height: 120, borderRadius: 38, right: -48, top: -50, opacity: 0.78, transform: [{ rotate: '18deg' }], pointerEvents: 'none' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  emblem: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-3deg' }] },
  emblemText: { color: Brand.onBlue, fontSize: 19, lineHeight: 23, fontWeight: '900' },
  kindPill: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  title: { fontFamily: Fonts.rounded, fontSize: 28, lineHeight: 36, fontWeight: '900', letterSpacing: -0.55 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  locationDot: { width: 7, height: 7, borderRadius: 4 },
  summary: { fontSize: 17, lineHeight: 28 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tag: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  divider: { height: 10, marginHorizontal: -18 },
  notice: { borderWidth: 1, borderRadius: 20, padding: Spacing.three },
});
