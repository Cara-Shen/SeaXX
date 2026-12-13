import { prepareTagSelection, tagKey } from './topic-tags.ts';

export type PostTaxonomyInput = { topicCode: string; tagIds: string[]; customLabels?: string[] };

export function sameTaxonomy(a: PostTaxonomyInput, b: PostTaxonomyInput) {
  const first = [...new Set(a.tagIds)].sort();
  const second = [...new Set(b.tagIds)].sort();
  const firstLabels = [...new Set((a.customLabels ?? []).map(tagKey))].sort();
  const secondLabels = [...new Set((b.customLabels ?? []).map(tagKey))].sort();
  return a.topicCode === b.topicCode && first.length === second.length && first.every((id, index) => id === second[index])
    && firstLabels.length === secondLabels.length && firstLabels.every((label, index) => label === secondLabels[index]);
}

export function hasUnsavedPostEdit(
  original: { title: string; body: string; taxonomy?: PostTaxonomyInput },
  current: { title: string; body: string; taxonomy?: PostTaxonomyInput },
) {
  return original.title.trim() !== current.title.trim() || original.body.trim() !== current.body.trim()
    || Boolean(original.taxonomy && current.taxonomy && !sameTaxonomy(original.taxonomy, current.taxonomy));
}

export function preparePostEdit(title: string, body: string, taxonomy?: PostTaxonomyInput) {
  const nextTitle = title.trim();
  const nextBody = body.trim();
  const titleLength = Array.from(nextTitle).length;
  const bodyLength = Array.from(nextBody).length;
  if (titleLength < 4 || titleLength > 160) throw new Error('标题需要 4–160 个字。');
  if (bodyLength < 1 || bodyLength > 30000) throw new Error('正文不能为空，且不能超过 30000 个字。');
  if (taxonomy) {
    if (!/^[a-z0-9_]+$/.test(taxonomy.topicCode)) throw new Error('请选择有效的话题。');
    const selection = prepareTagSelection(taxonomy.tagIds, taxonomy.customLabels);
    return { title: nextTitle, body: nextBody, taxonomy: { topicCode: taxonomy.topicCode, tagIds: selection.tagIds, ...(taxonomy.customLabels ? { customLabels: selection.customLabels } : {}) } };
  }
  return { title: nextTitle, body: nextBody, taxonomy: undefined };
}
