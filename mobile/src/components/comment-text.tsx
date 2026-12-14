import { useColorScheme } from 'react-native';
import { Brand, Night } from '@/constants/brand';
import { router } from 'expo-router';
import type { StyleProp, TextStyle } from 'react-native';

import { commentRefSegments } from '@/utils/comment-extras';
import { PostText } from './post-text';
import { ThemedText } from './themed-text';

export function CommentText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  return <ThemedText style={style}>{commentRefSegments(text).map((part, index) => part.postId ? <ThemedText key={index} accessibilityRole="link" accessibilityLabel="打开引用帖子" style={{ color: night?.link ?? Brand.blueStrong }} onPress={(event) => { event.stopPropagation(); router.push({ pathname: '/post/[id]', params: { id: part.postId! } }); }}>查看引用帖子</ThemedText> : <PostText key={index} text={part.text} style={style} allowReferences={false} />)}</ThemedText>;
}
