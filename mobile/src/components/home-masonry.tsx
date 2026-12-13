import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { homeColumns, type MasonryPost } from '@/utils/home-masonry';

// Two independent stacks, not a flex-wrapped grid with synchronized row heights.
// Shared by Home and Search, with the same media/title placement rules.
export function HomeMasonry<Post extends MasonryPost>({ posts, renderPost }: { posts: Post[]; renderPost: (post: Post) => ReactNode }) {
  const [width, setWidth] = useState(340);
  const columns = homeColumns(posts, (width - 8) / 2);
  return <View testID="home-masonry" style={styles.grid} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {columns.map((column, index) => <View key={index} testID={`home-column-${index}`} style={styles.column}>
      {column.map(post => <View key={post.id} testID={`home-tile-${post.id}`}>{renderPost(post)}</View>)}
    </View>)}
  </View>;
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, width: '100%' },
  column: { flex: 1, minWidth: 0, gap: 10 },
});
