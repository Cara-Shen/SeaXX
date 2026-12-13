import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { PrimaryButton } from './product-ui';
import { ThemedText } from './themed-text';

export function UnsavedChangesDialog({ visible, onContinue, onDiscard, description = '离开后，这次修改不会保留。', discardLabel = '放弃修改并离开' }: {
  visible: boolean; onContinue: () => void; onDiscard: () => void; description?: string; discardLabel?: string;
}) {
  const theme = useTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onContinue}>
    <View style={styles.backdrop}>
      <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold" style={styles.title}>修改还未保存</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{description}</ThemedText>
        <PrimaryButton label="继续编辑" onPress={onContinue} />
        <Pressable accessibilityRole="button" style={styles.discard} onPress={onDiscard}>
          <ThemedText type="smallBold" themeColor="textSecondary">{discardLabel}</ThemedText>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(12, 25, 45, 0.28)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 360, borderRadius: 24, padding: 24, gap: 16 },
  title: { fontSize: 20, lineHeight: 28 },
  discard: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
