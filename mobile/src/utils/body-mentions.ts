import { insertBodyTool, validBodyReferences, type BodyReference } from './body-references.ts';

export type MentionToken = { start: number; end: number; query: string };
const tail = /[@＠]([^\s@＠#`()[\]{}<>/\\:：,，。!?！？;；]{0,40})$/u;
const rest = /^[^\s@＠#`()[\]{}<>/\\:：,，。!?！？;；]*/u;

export function activeMention(body: string, references: BodyReference[], selection: { start: number; end: number }): MentionToken | null {
  if (selection.start !== selection.end || selection.start < 0 || selection.end > body.length) return null;
  const match = body.slice(Math.max(0, selection.start - 161), selection.start).match(tail);
  if (!match) return null;
  const start = selection.start - match[0].length;
  if (start > 0 && /[\p{L}\p{M}\p{N}_./+%\-]/u.test(body[start - 1])) return null;
  if (validBodyReferences(body, references).some(ref => start < ref.end && selection.start >= ref.start)) return null;
  if ([...body.matchAll(/```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)/g)].some(m => start >= m.index! && start < m.index! + m[0].length)) return null;
  const suffix = body.slice(selection.start).match(rest)![0];
  if (Array.from(match[1] + suffix).length > 40) return null;
  return { start, end: selection.start + suffix.length, query: match[1] };
}

export function insertMention(body: string, references: BodyReference[], selection: { start: number; end: number }, token: MentionToken, person: { id: string; name: string }) {
  const current = activeMention(body, references, selection);
  if (!current || current.start !== token.start || current.end !== token.end || current.query !== token.query) return null;
  return insertBodyTool(body, references, '', current, { kind: 'person', ...person });
}
