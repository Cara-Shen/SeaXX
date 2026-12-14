import { Brand, byScheme } from '@/constants/brand';
import { router } from 'expo-router';
import { useColorScheme, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { hashtagSegments } from '@/utils/post-presentation';
import { bodyReferenceSegments, parseBodyReferences } from '@/utils/body-references';
import { ThemedText } from './themed-text';

export function PostText({ text, labels = [], style, numberOfLines, allowReferences = true }: { text: string; labels?: string[]; style?: StyleProp<TextStyle>; numberOfLines?: number; allowReferences?: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const parsed = allowReferences ? parseBodyReferences(text) : { text, references: [] };
  return <ThemedText style={style} numberOfLines={numberOfLines}>
    {bodyReferenceSegments(parsed.text, parsed.references).flatMap((part, partIndex) => part.reference ? <ThemedText key={`r${partIndex}`} accessibilityRole="link" accessibilityLabel={part.reference.kind === 'person' ? `查看${part.text}的主页` : `打开引用帖子${part.text}`} style={styles.hashtag} onPress={event => {
      event.stopPropagation();
      const ref = part.reference!;
      router.push({ pathname: ref.kind === 'person' ? '/person/[id]' : '/post/[id]', params: { id: ref.id } });
    }}>{part.text}</ThemedText> : hashtagSegments(part.text, labels).map((segment, index) => segment.tag ? (
      <ThemedText key={`${partIndex}:${index}`} accessibilityRole="link" accessibilityLabel={`查看话题${segment.tag}`} onPress={(event) => { event.stopPropagation(); router.push({ pathname: '/topic/[label]', params: { label: segment.tag! } }); }} style={styles.hashtag}>{segment.text}</ThemedText>
    ) : segment.text))}
  </ThemedText>;
}

export function PostHashtags({ labels, numberOfLines }: { labels: string[]; numberOfLines?: number }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  if (!labels.length) return null;
  return <ThemedText numberOfLines={numberOfLines} style={styles.line}>
    {labels.map((label, index) => <ThemedText key={label} accessibilityRole="link" accessibilityLabel={`查看话题${label}`} onPress={(event) => { event.stopPropagation(); router.push({ pathname: '/topic/[label]', params: { label } }); }} style={styles.hashtag}>{index ? '  ' : ''}#{label}</ThemedText>)}
  </ThemedText>;
}

const sheets = byScheme(night => StyleSheet.create({
  hashtag: { color: night?.link ?? Brand.blueStrong, fontSize: 15, lineHeight: 24 },
  line: { fontSize: 14, lineHeight: 24 },
}));
