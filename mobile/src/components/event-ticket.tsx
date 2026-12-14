import { useColorScheme, View } from 'react-native';
import { Brand, Night } from '@/constants/brand';
import type { CommunityEvent } from '@/data/fixtures';
import { eventDateBadge, eventFormatLabels, eventTime } from '@/utils/event-time';
import { EventLinks } from './event-links';
import { EventGroupEntry } from './event-group-entry';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';

export function EventTicket({ event, title, preview = false }: { event: CommunityEvent; title: string; preview?: boolean }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const accent = night?.link ?? Brand.blueStrong;
  const badge = eventDateBadge(event);
  const place = [event.location, event.region].filter(Boolean).join(' · ');
  return <View style={{ backgroundColor: night?.inset ?? Brand.blueTint, borderRadius: 20, padding: 16, gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {badge && <View style={{ alignItems: 'center', backgroundColor: night?.surface ?? Brand.white, minWidth: 58, borderRadius: 13, overflow: 'hidden' }}>
        <ThemedText style={{ backgroundColor: Brand.blue, color: Brand.onBlue, width: '100%', textAlign: 'center', fontSize: 13, fontWeight: '600' }}>{badge.month}月</ThemedText>
        <ThemedText style={{ fontWeight: '700', fontSize: 24, lineHeight: 38 }}>{badge.day}</ThemedText>
      </View>}
      <View style={{ flex: 1, gap: 4 }}>
        <ThemedText type="smallBold" themeColor="primary">活动 · {eventFormatLabels[event.format]}</ThemedText>
        <ThemedText style={{ fontSize: 21, lineHeight: 30, fontWeight: '700' }}>{title}</ThemedText>
      </View>
    </View>
    <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: night?.border ?? Brand.blueBorder }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <SocialIcon name="calendar" size={18} color={accent} />
      <ThemedText type="smallBold" style={{ flex: 1 }}>{eventTime(event)}</ThemedText>
    </View>
    {place ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <SocialIcon name={event.format === 'online' ? 'share' : 'location'} size={18} color={accent} />
      <ThemedText type="small" style={{ flex: 1 }}>{place}</ThemedText>
    </View> : null}
    {preview ? <>
      {event.onlineUrl && <ThemedText type="small">参与链接 · {event.onlineUrl}</ThemedText>}
      {event.registrationUrl && <ThemedText type="small">报名链接 · {event.registrationUrl}</ThemedText>}
    </> : <>
      <EventLinks key={event.id} event={event} />
      <EventGroupEntry eventId={event.id} />
    </>}
  </View>;
}
