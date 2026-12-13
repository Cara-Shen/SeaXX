import { useEffect, useMemo, useState } from 'react';
import { PanResponder, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { createHomeSwipe, type HomeFeedView } from '@/utils/home-swipe';

const point = (event: GestureResponderEvent) => event.nativeEvent.touches?.[0] ?? event.nativeEvent.changedTouches?.[0] ?? event.nativeEvent;

// Event-only mutable state, outside React render/ref access. It survives tab
// changes so a layout of unchanged width need not fire again for the next tab.
function createSwipeSurface() {
  let width = 0, mounted = true;
  let startX = 0, startY = 0, moved = false;
  let active: ReturnType<typeof createHomeSwipe> | null = null;
  return {
    activate() { mounted = true; },
    dispose() { mounted = false; active?.cancel(); active = null; },
    cancel() { active?.cancel(); active = null; },
    layout(next: number) { if (next !== width) active?.cancel(); width = next; },
    begin(view: HomeFeedView, event: GestureResponderEvent) {
      active?.cancel();
      const touch = point(event);
      startX = touch.pageX; startY = touch.pageY; moved = false;
      active = createHomeSwipe(view, touch.pageX, touch.pageY, width);
      if (event.nativeEvent.touches.length !== 1) active.cancel();
    },
    move(event: GestureResponderEvent) {
      const touch = point(event);
      if (Math.hypot(touch.pageX - startX, touch.pageY - startY) >= 14) moved = true;
      return active?.move(touch.pageX, touch.pageY, event.nativeEvent.touches.length) ?? false;
    },
    end(event: GestureResponderEvent) {
      const touch = point(event), next = active?.end(touch.pageX, touch.pageY);
      active = null;
      return mounted ? next : undefined;
    },
    consumeClick() { const block = moved; moved = false; return block; },
  };
}

export function useHomeSwipe(view: HomeFeedView, onChange: (view: HomeFeedView) => void) {
  const [surface] = useState(createSwipeSurface);
  useEffect(() => { surface.activate(); return () => surface.dispose(); }, [surface]);
  useEffect(() => { surface.cancel(); }, [view, surface]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponderCapture: event => {
      surface.begin(view, event);
      return false;
    },
    onMoveShouldSetPanResponderCapture: event => {
      return surface.move(event);
    },
    onPanResponderMove: event => {
      surface.move(event);
    },
    onPanResponderRelease: event => {
      const next = surface.end(event);
      if (next) onChange(next);
    },
    onPanResponderTerminate: () => surface.cancel(),
    onPanResponderReject: () => surface.cancel(),
    onPanResponderTerminationRequest: () => true,
  }), [view, onChange, surface]);
  return { panHandlers: pan.panHandlers, shouldBlockClick: surface.consumeClick, onLayout: (event: LayoutChangeEvent) => surface.layout(event.nativeEvent.layout.width) };
}
