import { useState } from 'react';
import { Modal, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Brand } from '@/constants/brand';
import { calendarDays, eventCalendarValue } from '@/utils/event-calendar';
import { parseEventStart } from '@/utils/event-discovery';
import { ThemedText } from './themed-text';
import { ActionNotice } from './product-ui';

export function EventTimePicker({ value, onChange, onClose }: { value: string; onChange: (value: string) => void; onClose: () => void }) {
  const today = new Date(), match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(value.trim());
  const [year, setYear] = useState(match ? Number(match[1]) : today.getFullYear()), [month, setMonth] = useState(match && Number(match[2]) >= 1 && Number(match[2]) <= 12 ? Number(match[2]) - 1 : today.getMonth());
  const [date, setDate] = useState(match ? match[0].slice(0, 10) : `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);
  const [hour, setHour] = useState(match?.[4] ?? '18'), [minute, setMinute] = useState(match?.[5] ?? '00'), [error, setError] = useState<string | null>(null);
  const move = (amount: number) => { const next = month + amount; if (next < 0) { if (year <= 1) return; setYear(year - 1); setMonth(11); } else if (next > 11) { if (year >= 9999) return; setYear(year + 1); setMonth(0); } else setMonth(next); };
  const confirm = () => { try { const next = eventCalendarValue(date, hour, minute), result = parseEventStart(next); if (result.error) throw Error(result.error); onChange(next); onClose(); } catch (reason) { setError(reason instanceof Error ? reason.message : '请选择有效时间。'); } };
  return <Modal visible transparent animationType="slide" onRequestClose={onClose}>
    <SafeAreaProvider><SafeAreaView style={styles.backdrop}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}><View style={styles.sheet} accessibilityViewIsModal>
      <View style={styles.header}><Pressable accessibilityRole="button" onPress={onClose} style={styles.control}><ThemedText style={styles.secondary}>取消</ThemedText></Pressable><ThemedText style={styles.title}>活动时间</ThemedText><Pressable accessibilityRole="button" onPress={confirm} style={styles.control}><ThemedText style={styles.confirm}>确定</ThemedText></Pressable></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.month}><Pressable accessibilityRole="button" accessibilityLabel="上个月" onPress={() => move(-1)} style={styles.control}><ThemedText>‹</ThemedText></Pressable><ThemedText style={styles.title}>{year} 年 {month + 1} 月</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="下个月" onPress={() => move(1)} style={styles.control}><ThemedText>›</ThemedText></Pressable></View>
        <View style={styles.grid}>{['一', '二', '三', '四', '五', '六', '日'].map(day => <View key={day} style={styles.cell}><ThemedText style={styles.secondary}>{day}</ThemedText></View>)}
          {calendarDays(year, month).map(day => <Pressable key={day.value} accessibilityRole="button" accessibilityLabel={day.value} accessibilityState={{ selected: date === day.value }} onPress={() => { setDate(day.value); setError(null); }} style={[styles.cell, date === day.value && styles.selected]}><ThemedText style={[styles.day, !day.current && styles.faded, date === day.value && styles.confirm]}>{day.day}</ThemedText></Pressable>)}
        </View>
        <View style={styles.time}><ThemedText>{date}</ThemedText><TextInput accessibilityLabel="小时" keyboardType="number-pad" maxLength={2} value={hour} onChangeText={setHour} style={styles.input} /><ThemedText>:</ThemedText><TextInput accessibilityLabel="分钟" keyboardType="number-pad" maxLength={2} value={minute} onChangeText={setMinute} style={styles.input} /></View>
        {error ? <ActionNotice message={error} /> : null}
      </ScrollView>
    </View></KeyboardAvoidingView></SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const styles = StyleSheet.create({
  keyboard: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#14233B55' }, sheet: { width: '100%', maxWidth: 500, maxHeight: '95%', alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 24, overflow: 'hidden' }, header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.blueBorder },
  control: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }, title: { fontSize: 16, lineHeight: 24, fontWeight: '600' }, secondary: { fontSize: 13, lineHeight: 20, color: '#71838A' }, confirm: { color: Brand.blueStrong, fontWeight: '600' }, content: { paddingHorizontal: 6, paddingBottom: 22, gap: 12 },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, grid: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { width: '14.285714%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, selected: { backgroundColor: Brand.blueSoft }, day: { fontSize: 15, lineHeight: 22, color: Brand.ink }, faded: { color: '#B3BCC4' }, time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }, input: { width: 52, minHeight: 48, borderRadius: 12, textAlign: 'center', fontSize: 18, color: Brand.ink, backgroundColor: Brand.blueTint },
});
