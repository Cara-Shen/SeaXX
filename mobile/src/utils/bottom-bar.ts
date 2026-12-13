// One owner for bottom spacing. Compact larger iOS insets with a bounded
// reduction; retain smaller gutters and complete Android/Web OS insets.
// Post reading has its own compact variant; phone acceptance is still required.
export const TAB_CONTROL_HEIGHT = 52;
export const POST_CONTROL_HEIGHT = 52;

export function bottomBarInset(inset: number, platform: string, keyboardVisible = false, surface: 'standard' | 'post' = 'standard') {
  const safe = Number.isFinite(inset) ? Math.max(0, inset) : 0;
  if (platform !== 'ios') return safe;
  if (keyboardVisible) return 0;
  // Post controls need less empty space below their 44-point targets. Keep a
  // nonzero gesture gutter; do not change the accepted tab/chat spacing.
  if (surface === 'post') return safe - Math.min(22, Math.max(0, safe - 12));
  // Small/landscape insets remain untouched; never remove a nonzero inset.
  return safe - Math.min(12, Math.max(0, safe - 20));
}
