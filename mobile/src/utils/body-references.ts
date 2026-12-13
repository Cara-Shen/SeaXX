// Public links live in existing body text; visible ranges belong to the editor.
export type BodyReference = { start: number; end: number; kind: 'person' | 'post'; id: string; label: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cleanLabel = (value: string) => value.replace(/[\r\n\t\[\]\\]/g, ' ').trim();
export function validBodyReferences(body: string, references: BodyReference[] = []) {
  let end = 0;
  return references.slice().sort((a, b) => a.start - b.start).filter(ref => {
    const valid = ref && ['person', 'post'].includes(ref.kind) && uuid.test(ref.id) && Number.isSafeInteger(ref.start)
      && Number.isSafeInteger(ref.end) && ref.start >= end && ref.end <= body.length && ref.end > ref.start
      && typeof ref.label === 'string' && ref.label.length <= 160 && body.slice(ref.start, ref.end) === ref.label;
    if (valid) end = ref.end;
    return valid;
  });
}
export function parseBodyReferences(source: string) {
  const expression = /\[([^\]\n]{1,160})\]\(seaxx:\/\/(person|post)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/gi;
  const excluded = [...source.matchAll(/```[\s\S]*?```|`[^`\n]*`/g)].map(m => [m.index!, m.index! + m[0].length]);
  let text = '', cursor = 0;
  const references: BodyReference[] = [];
  for (const match of source.matchAll(expression)) {
    if (excluded.some(([start, end]) => match.index! >= start && match.index! < end)) continue;
    text += source.slice(cursor, match.index);
    const start = text.length; text += match[1];
    references.push({ start, end: text.length, label: match[1], kind: match[2].toLowerCase() as BodyReference['kind'], id: match[3] });
    cursor = match.index! + match[0].length;
  }
  return { text: text + source.slice(cursor), references };
}
export function serializeBodyReferences(body: string, references: BodyReference[] = []) {
  let result = body;
  for (const ref of validBodyReferences(body, references).reverse()) {
    result = result.slice(0, ref.start) + `[${ref.label}](seaxx://${ref.kind}/${ref.id})` + result.slice(ref.end);
  }
  if (Array.from(result.trim()).length > 30000) throw Error('正文和引用信息超出长度限制，请缩短内容。');
  return result;
}
export function bodyReferenceSegments(text: string, references: BodyReference[] = []) {
  const parts: { text: string; reference?: BodyReference }[] = [];
  let cursor = 0;
  for (const ref of validBodyReferences(text, references)) {
    if (ref.start > cursor) parts.push({ text: text.slice(cursor, ref.start) });
    parts.push({ text: ref.label, reference: ref }); cursor = ref.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}
export function bodyTagSource(text: string, references: BodyReference[] = []) {
  let result = text;
  for (const ref of validBodyReferences(text, references).reverse()) result = result.slice(0, ref.start) + ' '.repeat(ref.end - ref.start) + result.slice(ref.end);
  return result;
}
// Changing a name invalidates its link rather than guessing from a nickname.
export function rebaseBodyReferences(before: string, after: string, references: BodyReference[] = []) {
  let start = 0, suffix = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  while (suffix < before.length - start && suffix < after.length - start && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
  const oldEnd = before.length - suffix, delta = after.length - before.length;
  return validBodyReferences(after, references.flatMap(ref => ref.end <= start ? [ref]
    : ref.start >= oldEnd ? [{ ...ref, start: ref.start + delta, end: ref.end + delta }] : []));
}
export function changedBodyCursor(before: string, after: string) {
  let start = 0, suffix = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  while (suffix < before.length - start && suffix < after.length - start && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
  return after.length - suffix;
}
export function insertBodyTool(body: string, references: BodyReference[], addition: string, selection: { start: number; end: number }, target?: { kind: BodyReference['kind']; id: string; name: string }) {
  const start = Math.max(0, Math.min(body.length, selection.start)), end = Math.max(start, Math.min(body.length, selection.end));
  const label = target ? target.kind === 'person' ? `@${cleanLabel(target.name)}` : `「${cleanLabel(target.name).slice(0, 100)}」` : '';
  if (target && (!uuid.test(target.id) || label.length > 160 || !cleanLabel(target.name))) throw Error('暂时无法引用这个内容。');
  const insert = target ? `${label} ` : (addition === '#' || addition === '@') && start > 0 && !/\s/.test(body[start - 1]) ? ` ${addition}` : addition;
  const text = body.slice(0, start) + insert + body.slice(end);
  if (text.length > 30000) throw Error('正文不能超过 30000 个字。');
  const next = validBodyReferences(body, references).flatMap(ref => ref.end <= start ? [ref]
    : ref.start >= end ? [{ ...ref, start: ref.start + insert.length - (end - start), end: ref.end + insert.length - (end - start) }] : []);
  if (target) next.push({ start, end: start + label.length, label, kind: target.kind, id: target.id });
  return { text, references: validBodyReferences(text, next), cursor: start + insert.length };
}
