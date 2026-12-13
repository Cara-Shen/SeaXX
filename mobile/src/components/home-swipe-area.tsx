import { View, type ViewProps } from 'react-native';

export type HomeSwipeAreaProps = ViewProps & { shouldBlockClick: () => boolean };

export function HomeSwipeArea({ shouldBlockClick: _shouldBlockClick, ...props }: HomeSwipeAreaProps) {
  return <View {...props} style={[{ flex: 1 }, props.style]} />;
}
