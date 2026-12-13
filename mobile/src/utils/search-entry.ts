export const SEARCH_PROMPTS = ['洛杉矶', 'TikTok Shop', 'Shopify', '仓储与履约', '营销与增长', '活动'];
export function searchTerm(value: string) {
  const clean = value.trim();
  if (Array.from(clean).length > 80) throw new Error('搜索词请控制在 80 个字以内。');
  return clean;
}
export function rememberSearch(history: string[], value: string) {
  const term = searchTerm(value);
  if (!term) return [...history];
  const key = (text: string) => text.normalize('NFKC').toLowerCase();
  return [term, ...history.filter((item) => key(item) !== key(term))].slice(0, 8);
}
// In-memory only: no cloud history, telemetry, browser storage or cross-account list.
export function createSearchSession() {
  const accounts = new Map<string, string[]>();
  return {
    read: (account: string) => [...(accounts.get(account) ?? [])],
    remember(account: string, value: string) { const next = rememberSearch(accounts.get(account) ?? [], value); accounts.set(account, next); return [...next]; },
    clear(account: string) { accounts.delete(account); },
  };
}
export const searchSession = createSearchSession();
