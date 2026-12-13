import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { policies, supportEmail } from '@/constants/policies';
import { ThemedText } from './themed-text';
import { ActionNotice } from './product-ui';

export function PolicyLinks({ contact = false }: { contact?: boolean }) {
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const open = async (url: string) => {
    try { await Linking.openURL(url); } catch { setError('暂时无法打开，请稍后重试。'); }
  };
  return <View>{policies.map(policy => <View key={policy.key}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: selected === policy.key }} onPress={() => { setError(''); setSelected(previous => previous === policy.key ? '' : policy.key); }} style={{ minHeight: 46, justifyContent: 'center' }}>
      <ThemedText>{policy.title} {selected === policy.key ? '⌃' : '›'}</ThemedText></Pressable>
    {selected === policy.key && <View style={{ gap: 8, paddingBottom: 12 }}>{policy.paragraphs.map(paragraph => <ThemedText key={paragraph} type="small">{paragraph}</ThemedText>)}
      {!!policy.url && <Pressable accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => void open(policy.url)}><ThemedText>打开网页版</ThemedText></Pressable>}</View>}
  </View>)}
    {contact && <Pressable accessibilityRole="button" style={{ minHeight: 46, justifyContent: 'center' }} onPress={() => supportEmail ? void open('mailto:' + supportEmail) : setError('客服邮箱尚待公布。')}><ThemedText>联系我们{supportEmail ? ' · ' + supportEmail : ''}</ThemedText></Pressable>}
    {!!error && <ActionNotice message={error} />}
  </View>;
}
