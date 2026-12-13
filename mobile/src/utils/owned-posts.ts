export type PostVisibility = 'public' | 'only_me';
export type OwnedPostSection = 'active' | 'archived' | 'trashed';
export type OwnedPostState = { postId: string; title: string; visibility: PostVisibility; section: OwnedPostSection; revision: number; manageable: boolean; removed?: boolean };
export type OwnedPostAction = 'public' | 'only_me' | 'archive' | 'trash' | 'restore';
export const ownedPostLabels = { active: '我的帖子', archived: '存档', trashed: '回收站' } as const;
export const visibilityLabels = { public: '公开', only_me: '仅自己可见' } as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function readOwnedPostState(value: unknown): OwnedPostState {
  const row = value as OwnedPostState;
  if (!row || !uuid.test(row.postId) || typeof row.title !== 'string' || !['public', 'only_me'].includes(row.visibility) || !['active', 'archived', 'trashed'].includes(row.section) || typeof row.manageable !== 'boolean' || !Number.isSafeInteger(row.revision) || row.revision < 0) throw Error('帖子管理状态暂时无法确认。');
  return row;
}
export function ownedPostTarget(current: OwnedPostState, action: OwnedPostAction) {
  if (!current.manageable) throw Error('这篇帖子目前不能操作。');
  if (['public', 'only_me'].includes(action)) {
    if (current.section !== 'active') throw Error('请先恢复这篇帖子。');
    return { section: 'active' as const, visibility: action as PostVisibility };
  }
  if (action === 'archive' && current.section === 'active') return { section: 'archived' as const, visibility: current.visibility };
  if (action === 'trash' && current.section !== 'trashed') return { section: 'trashed' as const, visibility: current.visibility };
  if (action === 'restore' && current.section !== 'active') return { section: 'active' as const, visibility: 'only_me' as const };
  throw Error('帖子状态已变化，请重新加载。');
}
export function matchesOwnedPostTarget(current: OwnedPostState, before: OwnedPostState, action: OwnedPostAction) {
  const target = ownedPostTarget(before, action);
  return current.postId === before.postId && current.manageable && current.revision === before.revision + 1 && current.section === target.section && current.visibility === target.visibility;
}
