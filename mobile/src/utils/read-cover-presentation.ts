import type { SupabaseClient } from '@supabase/supabase-js';
import { isCoverStyle, prepareCoverText, type CoverStyle } from './cover-style.ts';

// A missing new column must not discard an existing saved style on older servers.
export async function readCoverPresentation(db: Pick<SupabaseClient, 'from'>, ids: string[]) {
  let result: { data: { id: string; cover_style?: unknown; cover_text?: string | null }[] | null; error: { code: string; message?: string } | null } = await db.from('posts').select('id, cover_style, cover_text').in('id', ids);
  if (result.error && ['42703', 'PGRST204'].includes(result.error.code)) {
    const legacy = await db.from('posts').select('id, cover_style').in('id', ids);
    if (legacy.error && ['42703', 'PGRST204'].includes(legacy.error.code)) return new Map<string, { coverStyle?: CoverStyle; coverText?: string }>();
    result = legacy;
  }
  if (result.error) throw new Error(result.error.message || '封面暂时无法加载，请重试。');
  return new Map<string, { coverStyle?: CoverStyle; coverText?: string }>((result.data ?? []).map(row => [row.id, {
    coverStyle: isCoverStyle(row.cover_style) ? row.cover_style : undefined,
    coverText: prepareCoverText(row.cover_text),
  }]));
}
