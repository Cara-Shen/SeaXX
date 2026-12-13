import { Brand } from '@/constants/brand';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedText } from './themed-text';

// Key by a confirmed receipt event. Never mount for pending/failed reports.
export function ReportToast() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 3200);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return <SafeAreaView pointerEvents="none" edges={['top']} style={styles.overlay}>
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toast}>
      <View style={styles.mark}><ThemedText style={styles.check}>✓</ThemedText></View>
      <View style={styles.copy}><ThemedText style={styles.title}>举报已收到</ThemedText><ThemedText style={styles.detail}>处理进度见设置中的「我的举报」</ThemedText></View>
    </View>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 20 },
  toast: { marginTop: 68, width: '100%', maxWidth: 360, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: Brand.blueSoft, borderWidth: 1, borderColor: '#BCD3F6', borderRadius: 18 },
  mark: { width: 30, height: 30, borderRadius: 15, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' }, check: { fontSize: 17, lineHeight: 22, color: Brand.onBlue, includeFontPadding: false },
  copy: { flex: 1, gap: 3 }, title: { fontSize: 14, lineHeight: 21, fontWeight: '600', color: '#142F53' }, detail: { fontSize: 11, lineHeight: 18, color: Brand.blueStrong },
});
