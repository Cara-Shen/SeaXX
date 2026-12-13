import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { ThemedText } from './themed-text';

// Opening is read-only. Enabling/joining requires an explicit action on the next screen.
export function EventGroupEntry({ eventId }: { eventId: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="查看活动群" onPress={() => router.push({ pathname: '/event-chat/[id]', params: { id: eventId } })} style={{ minHeight: 44, justifyContent: 'center' }}><ThemedText type="smallBold" themeColor="primary">活动讨论 →</ThemedText></Pressable>;
}
