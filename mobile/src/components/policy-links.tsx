import { Night } from '@/constants/brand';
import { useState } from 'react';
import { useColorScheme, Linking, Modal, ScrollView, Pressable, View } from 'react-native';
import { policies, supportEmail } from '@/constants/policies';
import { ThemedText } from './themed-text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ActionNotice, MobileTopBar } from './product-ui';

export function PolicyLinks({ contact = false }: { contact?: boolean }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const open = async (url: string) => {
    try { await Linking.openURL(url); } catch { setError('暂时无法打开，请稍后重试。'); }
  };
  return <View>{policies.map(policy => <View key={policy.key} style={{ borderTopWidth: 0.5, borderTopColor: night?.border ?? '#DDE8EA' }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: selected === policy.key }} onPress={() => { setError(''); setSelected(previous => previous === policy.key ? '' : policy.key); }} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <ThemedText type="smallBold">{policy.title}</ThemedText><ThemedText themeColor="textSecondary">›</ThemedText></Pressable>
    {selected === policy.key && <Modal visible animationType="slide" onRequestClose={() => setSelected('')}>
      <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' }}>
      <MobileTopBar title={policy.title} onBack={() => { setError(''); setSelected(''); }} />
      <ScrollView contentContainerStyle={{ gap: 16, padding: 20 }}>{policy.paragraphs.map(paragraph => <ThemedText key={paragraph} type="small">{paragraph}</ThemedText>)}
      {!!policy.url && <Pressable accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => void open(policy.url)}><ThemedText>打开网页版</ThemedText></Pressable>}
        {!!error && <ActionNotice message={error} />}
      </ScrollView></SafeAreaView></SafeAreaProvider></Modal>}
  </View>)}
    {contact && <Pressable accessibilityRole="button" style={{ minHeight: 46, justifyContent: 'center' }} onPress={() => supportEmail ? void open('mailto:' + supportEmail) : setError('客服邮箱尚待公布。')}><ThemedText>联系我们{supportEmail ? ' · ' + supportEmail : ''}</ThemedText></Pressable>}
    {!selected && !!error && <ActionNotice message={error} />}
  </View>;
}
