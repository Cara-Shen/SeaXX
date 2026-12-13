import { normalizeTag, prepareTagSelection, tagKey } from './topic-tags.ts';

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function bodyTagRanges(text: string, knownLabels: string[] = []) {
  const excluded = [...text.matchAll(/\[[^\]\n]{1,160}\]\(seaxx:\/\/(?:person|post)\/[0-9a-f-]{36}\)|https?:\/\/[^\s]+|www\.[^\s]+|```[\s\S]*?```|`[^`\n]*`/giu)]
    .map(match => ({ start: match.index!, end: match.index! + match[0].length }));
  const known = [...new Set(knownLabels)].filter(Boolean).sort((a, b) => b.length - a.length).map(escape);
  const pattern = new RegExp(`[#＃](${[...known, '[\\p{L}\\p{N}_-]+'].join('|')})(?=$|[^\\p{L}\\p{N}_-])`, 'giu');
  return [...text.matchAll(pattern)].filter(match => !/[A-Za-z0-9_\/#＃]/u.test(text[match.index! - 1] ?? '')
    && !excluded.some(range => match.index! >= range.start && match.index! < range.end))
    .map(match => ({ start: match.index!, end: match.index! + match[0].length, label: match[1].normalize('NFKC') }));
}

export function bodyTagLabels(text: string, knownLabels: string[] = []) {
  return bodyTagRanges(text, knownLabels).map(range => normalizeTag(range.label))
    .filter((label, index, all) => all.findIndex(other => tagKey(other) === tagKey(label)) === index);
}

export function prepareBodyTags(body: string, knownTags: { id: string; label: string }[] = [], retainedUnreadableIds: string[] = [], parserHints: string[] = []) {
  return prepareTagSelection(retainedUnreadableIds, bodyTagLabels(body, [...knownTags.map(tag => tag.label), ...parserHints]), '', knownTags);
}

// Old metadata becomes editable # text in the form only; never writes on open.
export function bodyWithLegacyTags(body: string, labels: string[]) {
  // Loading a legacy form must not validate unrelated body tokens: the owner
  // needs to be able to edit/fix them. Full validation belongs to explicit Save.
  const present = new Set(bodyTagRanges(body, labels).map(range => tagKey(range.label)));
  const missing = labels.filter((label, index, all) => !present.has(tagKey(label)) && all.findIndex(other => tagKey(other) === tagKey(label)) === index);
  return missing.length ? `${body}${body ? '\n\n' : ''}${missing.map(label => `#${label}`).join(' ')}` : body;
}
