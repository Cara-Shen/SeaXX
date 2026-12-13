import { bodyTagLabels, bodyTagRanges } from './body-tags.ts';
import { bodyTagSource, insertBodyTool, type BodyReference } from './body-references.ts';
import { MAX_TAGS, normalizeTag, tagKey } from './topic-tags.ts';

export type TagCandidate = { id: string; label: string; slug?: string; isActive?: boolean; labelUnavailable?: boolean };
export type TagSuggestion = TagCandidate & { reason: 'match' | 'alias'; source: 'rules-v1' };
// A replaceable candidate generator, not a feed ranker or an AI claim.
export type TagRecommender = (input: { title: string; body: string; tags: TagCandidate[]; references?: BodyReference[] }) => TagSuggestion[];
const aliases: Record<string, string[]> = {
  amazon: ['亚马逊', 'fba', 'fbm'], 亚马逊: ['amazon', 'fba', 'fbm'],
  shopify: ['独立站', 'dtc'], 独立站: ['shopify', 'dtc', 'direct to consumer'],
  'tiktok shop': ['tiktok电商', 'tk小店'], tiktok: ['tiktok shop', 'tk小店'],
  海外仓: ['海外仓储', '3pl', '第三方仓储'], 仓储: ['海外仓', '入仓', '库存'],
  物流: ['海运', '空运', '尾程', '清关'], 退货: ['退货处理', '退换货', 'returns'],
  退货处理: ['退货', '退换货', 'returns'], 营销: ['投放', '获客', 'marketing'],
  广告投放: ['投放', 'roas', 'cpc', '广告预算'], 税务: ['报税', 'sales tax', '纳税'],
  walmart: ['沃尔玛'], dtc: ['品牌独立站', '直接面向消费者', 'direct to consumer'],
  批发: ['wholesale', '经销', '分销'], 供应链: ['海外仓', '库存', '物流', '履约', '采购', '3pl'],
  运营: ['店铺运营', '转化率', '订单处理', '选品', '补货'],
  洛杉矶: ['los angeles'], 纽约: ['new york', 'nyc'], 消费品牌: ['消费品品牌', '品牌出海'],
};
function cleanText(text: string) {
  return text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)|https?:\/\/[^\s]+|www\.[^\s]+/giu, ' ').normalize('NFKC').toLowerCase();
}
function contains(text: string, word: string) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return /[a-z0-9]/i.test(word) ? new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'iu').test(text) : text.includes(word);
}
export const recommendTags: TagRecommender = ({ title, body, tags, references = [] }) => {
  const text = bodyTagSource(body, references);
  const present = new Set(bodyTagRanges(text, tags.map(tag => tag.label)).map(tag => tagKey(tag.label)));
  const heading = cleanText(title), content = cleanText(text);
  const seen = new Set<string>();
  return tags.flatMap(tag => {
    let label: string;
    try { label = normalizeTag(tag.label); } catch { return []; }
    const key = tagKey(label);
    if (tag.isActive === false || tag.labelUnavailable || present.has(key) || seen.has(key)) return [];
    seen.add(key);
    // Intent requires explicit user choice, never inferred from job/team keywords.
    if (['招聘', '寻求合作', '其它'].includes(key)) return [];
    const direct = Number(contains(heading, key)) * 8 + Number(contains(content, key)) * 4;
    const alias = (aliases[key] ?? []).reduce((score, word) => score + Number(contains(heading, word)) * 2 + Number(contains(content, word)), 0);
    if (!direct && !alias) return [];
    return [{ ...tag, label, score: direct + Math.min(alias, 3), reason: direct ? 'match' as const : 'alias' as const, source: 'rules-v1' as const }];
  }).sort((a, b) => b.score - a.score || tagKey(a.label).localeCompare(tagKey(b.label), 'zh-CN'))
    .slice(0, 5).map(({ score: _score, ...tag }) => tag);
};

export function activeTagQuery(body: string, cursor: number) {
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > body.length) return null;
  const match = /(?:^|[\s，。！？、（(])[#＃]([\p{L}\p{N}_-]{0,30})$/u.exec(body.slice(0, cursor));
  if (!match) return null;
  const start = cursor - match[1].length - 1;
  if ([...body.matchAll(/```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)|https?:\/\/[^\s]+/giu)].some(part => start >= part.index! && start < part.index! + part[0].length)) return null;
  const suffix = /^[\p{L}\p{N}_-]*/u.exec(body.slice(cursor))?.[0] ?? '';
  return { query: match[1], start, end: cursor + suffix.length };
}

export function insertSuggestedTag(body: string, references: BodyReference[], label: string, selection: { start: number; end: number }, knownLabels: string[], retainedCount = 0) {
  const normalized = normalizeTag(label);
  const source = bodyTagSource(body, references);
  const active = selection.start === selection.end ? activeTagQuery(source, selection.start) : null;
  const knownRange = active && bodyTagRanges(source, [...knownLabels, normalized]).find(range => range.start === active.start && range.end >= selection.start);
  const query = active ? { ...active, end: Math.max(active.end, knownRange ? knownRange.end : active.end) } : null;
  const withoutQuery = query ? source.slice(0, query.start) + ' '.repeat(query.end - query.start) + source.slice(query.end) : source;
  const current = bodyTagLabels(withoutQuery, knownLabels);
  if (current.some(value => tagKey(value) === tagKey(normalized))) throw Error('正文已包含这个标签。');
  if (current.length + retainedCount >= MAX_TAGS) throw Error('最多添加 5 个标签。');
  const target = query ? { start: query.start, end: query.end } : selection;
  const prefix = target.start > 0 && !/\s/u.test(body[target.start - 1]) ? ' ' : '';
  const result = insertBodyTool(body, references, `${prefix}#${normalized} `, target);
  // Spaces in canonical labels remain supported by the existing parser.
  bodyTagLabels(bodyTagSource(result.text, result.references), [...knownLabels, normalized]);
  return result;
}
