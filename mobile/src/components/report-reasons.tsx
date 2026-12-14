import { View } from 'react-native';
import { Chip } from './product-ui';
import { ThemedText } from './themed-text';

export function ReportReasons({ value, onChange, disabled }: { value: string; onChange: (text: string) => void; disabled: boolean }) {
  const reasons = ['垃圾广告', '骚扰辱骂', '疑似诈骗', '侵犯隐私', '不实信息'];
  return <View style={{ gap: 8 }}>
    <ThemedText type="small" themeColor="textSecondary">选择常见原因，或直接描述你遇到的问题</ThemedText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {reasons.map(label => <Chip key={label} selected={value === label} disabled={disabled || (!!value.trim() && !reasons.includes(value))} onPress={() => onChange(value === label ? '' : label)}>{label}</Chip>)}
    </View>
  </View>;
}
