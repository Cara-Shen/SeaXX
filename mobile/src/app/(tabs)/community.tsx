import { Brand, byScheme } from '@/constants/brand';
import { router } from 'expo-router';
import { useColorScheme, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, LoadingState, PageHeader, Screen, SectionHeader } from '@/components/product-ui';
import { UserAvatar } from '@/components/user-avatar';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import { useCommunity } from '@/hooks/use-content';
import { eventFormatLabels, eventTime } from '@/utils/event-time';
import { useAuth } from '@/auth/auth-context';
import { displayRole } from '@/utils/profile-role';

export default function CommunityScreen() {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();
  const { session } = useAuth();
  const { data, isLoading, error, retry } = useCommunity();
  const people = (data?.people ?? []).filter(person => person.id !== session?.user.id);
  const events = data?.events ?? [];

  return (
    <Screen quiet>
      <PageHeader showSearchAction title="社区" description="找同行，参加活动。" />
      {isLoading ? <LoadingState label="正在加载社区…" variant="list" /> : null}
      {error ? <ErrorState message={error} onRetry={retry} /> : null}
      <SectionHeader title="新朋友" />
      {!isLoading && !error && people.length === 0 ? <EmptyState title="还没有公开的同行主页" description="完善个人介绍，让同行更容易认识你。" /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.peopleRow}>
        {people.map((person) => (
          <Pressable
            key={person.id}
            accessibilityRole="link"
            accessibilityLabel={`查看${person.name}的主页`}
            onPress={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}
            style={({ pressed }) => [styles.personCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border, opacity: pressed ? 0.75 : 1 }]}>
            <View style={styles.avatarWell}><UserAvatar profileId={person.id} size={54} /></View>
            <ThemedText style={styles.personName} numberOfLines={1}>{person.name}</ThemedText>
            <ThemedText type="smallBold" themeColor="primary" numberOfLines={2} style={styles.personRole}>{displayRole(person.role) || '社区成员'}</ThemedText>
            {person.region ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{person.region}</ThemedText> : null}
          </Pressable>
        ))}
      </ScrollView>

      <SectionHeader title="近期活动" />
      {!isLoading && !error && events.length === 0 ? <ThemedText type="small" themeColor="textSecondary">近期还没有活动</ThemedText> : null}
      <View style={styles.eventList}>
        {events.map((event) => (
          <Pressable
            key={event.id}
            accessibilityRole={event.postId ? 'link' : undefined}
            accessibilityLabel={event.postId ? `查看活动：${event.title}` : undefined}
            disabled={!event.postId}
            onPress={() => event.postId && router.push({ pathname: '/post/[id]', params: { id: event.postId } })}
            style={({ pressed }) => [styles.eventCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border, opacity: pressed ? 0.8 : 1 }]}>
            <View style={[styles.dateCard, { backgroundColor: theme.primarySoft }]}>
              <ThemedText themeColor="primary" style={styles.dateNumber}>◎</ThemedText>
              <ThemedText themeColor="primary" style={styles.dateMonth}>{event.cancelled ? '已取消' : eventFormatLabels[event.format]}</ThemedText>
            </View>
            <View style={styles.eventCopy}>
              <View style={styles.eventTitleRow}>
                <ThemedText style={styles.eventTitle} numberOfLines={2}>{event.title}</ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">{eventTime(event)}</ThemedText>
              {event.location || event.region ? <ThemedText type="small" themeColor="textSecondary">{[event.location, event.region].filter(Boolean).join(' · ')}</ThemedText> : null}
            </View>
            {event.postId ? <ThemedText themeColor="primary" style={styles.chevron}>›</ThemedText> : null}
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const sheets = byScheme(night => StyleSheet.create({
  peopleRow: { gap: 12, paddingRight: Spacing.three, paddingVertical: 4 },
  personCard: { width: 138, borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 10, gap: 4, alignItems: 'center', overflow: 'hidden' },
  avatarWell: { padding: 5, borderRadius: 23, backgroundColor: night?.inset ?? Brand.blueTint, marginBottom: 4 },
  personName: { fontSize: 15, lineHeight: 23, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  personRole: { lineHeight: 20, textAlign: 'center', alignSelf: 'stretch' },
  eventList: { gap: 11 },
  eventCard: { minHeight: 88, borderWidth: 1, borderRadius: 22, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden', shadowColor: Brand.blue, shadowOffset: { width: 0, height: 7 }, shadowOpacity: 0.075, shadowRadius: 15, elevation: 2 },
  dateCard: { width: 56, height: 62, borderRadius: 18, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-2deg' }] },
  dateNumber: { fontSize: 23, lineHeight: 25, fontWeight: '900' },
  dateMonth: { fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.8 },
  eventCopy: { flex: 1, gap: 4 },
  eventTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  eventTitle: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '800' },
  chevron: { fontSize: 24 },
}));
