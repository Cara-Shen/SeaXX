import { View } from 'react-native';
import type { HomeSwipeAreaProps } from './home-swipe-area';

export function HomeSwipeArea({ shouldBlockClick, ...props }: HomeSwipeAreaProps) {
  // RN Web does not forward onClickCapture. Stop its compatibility click here
  // before a dragged card/hashtag/like can receive onPress; real taps still pass.
  return <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', touchAction: 'pan-y', userSelect: 'none' }}
    onClickCapture={event => { if (event.detail !== 0 && shouldBlockClick()) { event.preventDefault(); event.stopPropagation(); } }}
    onDragStart={event => event.preventDefault()}>
    <View {...props} style={[{ flex: 1 }, props.style]} />
  </div>;
}
