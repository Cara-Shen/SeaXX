import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import type { CommunityEvent } from '@/data/fixtures';
import { useTheme } from '@/hooks/use-theme';
import { eventLinks, registrationDeadline } from '@/utils/event-discovery';
import { ExternalLink } from './external-link';
import { ThemedText } from './themed-text';

export function EventLinks({ event, primary = false }: { event: CommunityEvent; primary?: boolean }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const deadline = event.registrationUrl ? registrationDeadline(event) : 0;
  useEffect(() => {
    if (!(deadline > now)) return;
    // Recheck long schedules before the platform's signed 32-bit timer limit.
    const timer = setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(0, deadline - Date.now())));
    return () => clearTimeout(timer);
  }, [deadline, now]);
  const links = eventLinks(event, now).filter(link => Boolean(link.action) === primary);
  const closed = primary && !event.cancelled && deadline > 0 && now >= deadline;
  if (!links.length && !closed) return null;

  return (
    <View style={[styles.list, primary && styles.footer]}>
      {closed && <ThemedText type="small" themeColor="textSecondary">报名已截止</ThemedText>}
      {links.map((link) => (
        <ExternalLink key={link.href} href={link.href} asChild onOpenError={() => setFailed(true)}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${link.action ?? link.label}，打开外部网站 ${link.host}`}
            // RN Web's View-backed links read anchor attributes from hrefAttrs, not target/rel.
            {...(Platform.OS === 'web' ? { hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {})}
            style={StyleSheet.flatten([styles.link, { backgroundColor: primary ? theme.primary : theme.backgroundElement }])}>
            <View style={styles.copy}>
              <ThemedText type="smallBold" themeColor={primary ? 'onPrimary' : 'primary'}>{link.action ?? link.label}</ThemedText>
              <ThemedText type="small" themeColor={primary ? 'onPrimary' : 'textSecondary'} numberOfLines={1}>{link.host} · 外部网站</ThemedText>
            </View>
            <ThemedText themeColor={primary ? 'onPrimary' : 'primary'}>↗</ThemedText>
          </Pressable>
        </ExternalLink>
      ))}
      {failed ? <ThemedText type="small" themeColor="error">链接暂时无法打开，请稍后重试。</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginTop: 6 },
  footer: { flex: 1, minWidth: 0, marginBottom: 6 },
  link: { minHeight: 56, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1, minWidth: 0, gap: 1 },
});
