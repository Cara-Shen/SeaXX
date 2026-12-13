export const homeFeedTabs = [
  { value: 'recommended', label: '推荐' },
  { value: 'following', label: '关注' },
  { value: 'local', label: '同城' },
] as const;
export type HomeFeedView = typeof homeFeedTabs[number]['value'];

// Decide once per gesture. An initial vertical drag remains vertical even if
// the finger later wanders sideways; edges are left to system back gestures.
export function createHomeSwipe(view: HomeFeedView, startX: number, startY: number, width: number) {
  let axis: 'pending' | 'horizontal' | 'vertical' | 'cancelled' =
    ![startX, startY, width].every(Number.isFinite) || width < 120 || startX < 24 || startX > width - 24 ? 'cancelled' : 'pending';
  let ended = false;
  const index = homeFeedTabs.findIndex(tab => tab.value === view);
  const adjacent = (dx: number) => homeFeedTabs[index + (dx < 0 ? 1 : -1)]?.value;
  const move = (x: number, y: number, touches = 1) => {
    if (ended || touches !== 1 || ![x, y].every(Number.isFinite)) { axis = 'cancelled'; return false; }
    const dx = x - startX, dy = y - startY;
    if (axis === 'pending') {
      if (Math.abs(dy) >= 12 && Math.abs(dy) >= Math.abs(dx)) axis = 'vertical';
      else if (Math.abs(dx) >= 14 && Math.abs(dx) > Math.abs(dy) * 1.4) axis = 'horizontal';
    }
    return axis === 'horizontal';
  };
  return {
    move,
    cancel() { axis = 'cancelled'; ended = true; },
    end(x: number, y: number): HomeFeedView | undefined {
      if (ended) return;
      const horizontal = move(x, y);
      ended = true;
      const dx = x - startX, dy = y - startY;
      if (!horizontal || Math.abs(dx) < Math.max(56, Math.min(96, width * 0.16)) || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
      return adjacent(dx);
    },
  };
}
