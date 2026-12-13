import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import type { CommunityEvent } from '@/data/fixtures';
import { useTheme } from '@/hooks/use-theme';
import { eventLinks } from '@/utils/event-discovery';
import { ExternalLink } from './external-link';
import { ThemedText } from './themed-text';

export function EventLinks({ event }: { event: CommunityEvent }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const links = eventLinks(event);
  if (!links.length) return null;

  return (
    <View style={styles.list}>
      {links.map((link) => (
        <ExternalLink key={link.href} href={link.href} asChild onOpenError={() => setFailed(true)}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${link.label}，打开外部网站 ${link.host}`}
            // RN Web's View-backed links read anchor attributes from hrefAttrs, not target/rel.
            {...(Platform.OS === 'web' ? { hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {})}
            style={StyleSheet.flatten([styles.link, { backgroundColor: theme.backgroundElement }])}>
            <View style={styles.copy}>
              <ThemedText type="smallBold" themeColor="primary">{link.label}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{link.host} · 外部网站</ThemedText>
            </View>
            <ThemedText themeColor="primary">↗</ThemedText>
          </Pressable>
        </ExternalLink>
      ))}
      {failed ? <ThemedText type="small" themeColor="error">链接暂时无法打开，请稍后重试。</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginTop: 6 },
  link: { minHeight: 56, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1, minWidth: 0, gap: 1 },
});
