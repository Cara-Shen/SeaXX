import { useState } from 'react';
import { useColorScheme, Keyboard, Pressable, View } from 'react-native';
import { Brand, Night } from '@/constants/brand';
import { eventFormatLabels } from '@/utils/event-time';
import { prepareEventDetails, deviceEventTimezone, type EventDetailsInput } from '@/utils/event-discovery';
import { EventTimePicker } from './event-time-picker';
import { Chip, Field } from './product-ui';
import { ThemedText } from './themed-text';
import { SocialIcon } from './social-icon';

export function EventFields({ value, disabled, onChange, validate, original }: {
  value: EventDetailsInput; disabled: boolean; onChange: (next: EventDetailsInput) => void; validate: boolean;
  original?: { wall: string; startsAt: string; timezone: string };
}) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const [open, setOpen] = useState(false);
  const update = (change: Partial<EventDetailsInput>) => onChange({ ...value, ...change });
  const result = prepareEventDetails(value, undefined, original);
  const errors = validate ? result.errors : {};
  return <View style={{ gap: 14, padding: 14, borderRadius: 16, backgroundColor: night?.inset ?? Brand.blueTint }}>
    <Pressable accessibilityRole="button" accessibilityLabel="从日历选择活动时间" disabled={disabled} onPress={() => { Keyboard.dismiss(); setOpen(true); }} style={{ flexDirection: 'row', minHeight: 44, alignItems: 'center', gap: 8 }}>
      <SocialIcon name="calendar" size={20} color={night?.link ?? Brand.blueStrong} />
      <ThemedText style={{ flex: 1, fontWeight: '700' }}>活动安排</ThemedText>
      <ThemedText type="small" themeColor="primary">选择日期与时间 ›</ThemedText>
    </Pressable>
    <Field appearance="quiet" label="开始时间" placeholder="YYYY-MM-DD HH:mm" value={value.startsAt} editable={!disabled} onChangeText={startsAt => update({ startsAt })} autoCorrect={false} error={validate || value.startsAt.trim().length >= 16 ? result.errors.startsAt : undefined} />
    <ThemedText type="small" themeColor="textSecondary">按设备时间填写 · {deviceEventTimezone()?.split('/').pop()?.replaceAll('_', ' ') || '时区未知'}</ThemedText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {(['in_person', 'online', 'hybrid'] as const).map(format => <Chip key={format} disabled={disabled} selected={value.format === format} onPress={() => update({ format })}>{eventFormatLabels[format]}</Chip>)}
    </View>
    <Field appearance="quiet" label={value.format === 'online' ? '平台或会议室（可选）' : '活动地点'} editable={!disabled} placeholder={value.format === 'online' ? '例如 Zoom' : '场地名称或详细地址'} value={value.locationName} onChangeText={locationName => update({ locationName })} error={errors.locationName} />
    <Field appearance="quiet" label="城市（可选）" placeholder="例如 Los Angeles, CA" value={value.region} editable={!disabled} onChangeText={region => update({ region })} />
    {value.format !== 'in_person' ? <Field appearance="quiet" label="线上参与链接（可选）" editable={!disabled} placeholder="https://…" value={value.onlineUrl} onChangeText={onlineUrl => update({ onlineUrl })} autoCapitalize="none" autoCorrect={false} keyboardType="url" error={errors.onlineUrl} /> : null}
    <Field appearance="quiet" label="报名链接（可选）" editable={!disabled} placeholder="https://…" value={value.registrationUrl} onChangeText={registrationUrl => update({ registrationUrl })} autoCapitalize="none" autoCorrect={false} keyboardType="url" error={errors.registrationUrl} />
    {open ? <EventTimePicker value={value.startsAt} onClose={() => setOpen(false)} onChange={startsAt => update({ startsAt })} /> : null}
  </View>;
}
