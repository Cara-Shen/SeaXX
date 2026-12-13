export const MAX_TAGS = 5;
export const POST_INTENT_LABELS = ['招聘', '寻求合作'] as const;





export function normalizeTag(value: string) {
  const label = value.normalize('NFKC').trim().replace(/^#+/, '').trim().replace(/ +/g, ' ');
  if (Array.from(label).length < 1 || Array.from(label).length > 30 || !/^[\p{L}\p{N}_-]+(?: [\p{L}\p{N}_-]+)*$/u.test(label)) {
    throw new Error('标签需要 1–30 个字，可用文字、数字、空格、_ 或 -。');
  }
  return label;
}

export function tagKey(label: string) { return label.normalize('NFKC').toLowerCase(); }

export function isPostIntentLabel(label: string) {
  return POST_INTENT_LABELS.some((intent) => tagKey(intent) === tagKey(label.trim().replace(/^[#＃]+/, '')));
}


export function prepareTagSelection(tagIds: string[], customLabels: string[] = [], pending = '', knownTags: { id: string; label: string }[] = []) {
  const ids = [...new Set(tagIds)];
  if (ids.some((id) => !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))) throw new Error('请选择有效标签。');
  const normalized = [...customLabels, ...(pending.trim() ? [pending] : [])].map(normalizeTag)
    .filter((label, index, all) => all.findIndex((other) => tagKey(other) === tagKey(label)) === index);
  const labels = normalized.filter((label) => {
    const existing = knownTags.find((tag) => tagKey(tag.label) === tagKey(label));
    if (!existing) return true;
    if (!ids.includes(existing.id)) ids.push(existing.id);
    return false;
  });
  if (ids.length + labels.length > MAX_TAGS) throw new Error('最多添加 5 个标签。');
  return { tagIds: ids, customLabels: labels };
}

