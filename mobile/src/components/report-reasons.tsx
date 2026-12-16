import { View } from 'react-native';
import { Chip } from './product-ui';
import { ThemedText } from './themed-text';

export function reportText(category: string, supplement: string) {
  return [category, supplement.trim()].filter(Boolean).join('：');
}

export function ReportReasons({ value, onChange, disabled }: { value: string; onChange: (text: string) => void; disabled: boolean }) {
  const reasons = ['垃圾广告', '骚扰辱骂', '疑似诈骗', '侵犯隐私', '不实信息'];
  return <View style={{ gap: 8 }}>
    <ThemedText type="small" themeColor="textSecondary">可选择一个原因，也可以直接填写说明</ThemedText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {reasons.map(label => <Chip key={label} selected={value === label} disabled={disabled} onPress={() => onChange(value === label ? '' : label)}>{label}</Chip>)}
    </View>
  </View>;
}
