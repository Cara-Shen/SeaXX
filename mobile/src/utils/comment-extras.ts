const postIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function mentionText(name: string) {
  const value = name.replace(/[\r\n\t]/g, ' ').trim();
  if (!value || Array.from(value).length > 80) throw new Error('这个用户名暂时无法引用。');
  return `@${value} `;
}
export function postQuote(id: string, title: string) {
  if (!postIdPattern.test(id)) throw new Error('只能引用已发布的有效帖子。');
  const label = Array.from(title.replace(/[\r\n\t]/g, ' ').trim()).slice(0, 100).join('');
  return `\n「${label || '引用帖子'}」\nseaxx://post/${id}\n`;
}
export function insertCommentText(body: string, addition: string, selection = { start: body.length, end: body.length }) {
  const start = Math.max(0, Math.min(body.length, selection.start));
  const end = Math.max(start, Math.min(body.length, selection.end));
  const text = body.slice(0, start) + addition + body.slice(end);
  if (Array.from(text.trim()).length > 3000) throw new Error('评论不能超过 3000 个字，请先缩短内容。');
  return { text, cursor: start + addition.length };
}
export function commentRefSegments(text: string): { text: string; postId?: string }[] {
  const parts: { text: string; postId?: string }[] = [];
  const expression = /(^|[\s（(])(seaxx:\/\/post\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}))(?=$|[\s）).,，。])/gi;
  let cursor = 0;
  for (const match of text.matchAll(expression)) {
    const start = match.index! + match[1].length;
    if (start > cursor) parts.push({ text: text.slice(cursor, start) });
    parts.push({ text: match[2], postId: match[3] }); cursor = start + match[2].length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}
