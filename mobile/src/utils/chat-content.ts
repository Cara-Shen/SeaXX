const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const postPattern = new RegExp(`^seaxx://post/(${uuid})$`, 'i');
const commentPattern = new RegExp(`^seaxx://comment/(${uuid})/(${uuid})$`, 'i');
const imagePattern = new RegExp(`^seaxx://dm-image/((${uuid})/${uuid}\\.(?:jpg|png|webp))$`, 'i');
export type ChatContent = { kind: 'text'; text: string } | { kind: 'post'; id: string } | { kind: 'comment'; postId: string; id: string } | { kind: 'image'; path: string; owner: string };
export function parseChatContent(body: string): ChatContent {
  const post = body.match(postPattern);
  if (post) return { kind: 'post', id: post[1] };
  const comment = body.match(commentPattern);
  if (comment) return { kind: 'comment', postId: comment[1], id: comment[2] };
  const image = body.match(imagePattern);
  if (image) return { kind: 'image', path: image[1], owner: image[2] };
  return { kind: 'text', text: body };
}
export function chatPreview(body: string) {
  const content = parseChatContent(body);
  return content.kind === 'image' ? '[图片]' : content.kind === 'post' ? '[分享帖子]' : content.kind === 'comment' ? '[分享评论]' : body;
}
export function sharedPostBody(id: string) {
  const body = `seaxx://post/${id}`;
  if (parseChatContent(body).kind !== 'post') throw new Error('帖子链接无效。');
  return body;
}
export function chatImageBody(path: string, owner: string) {
  const body = `seaxx://dm-image/${path}`;
  const parsed = parseChatContent(body);
  if (parsed.kind !== 'image' || parsed.owner !== owner) throw new Error('聊天图片不属于当前账号。');
  return body;
}

export function sharedCommentBody(postId: string, commentId: string) {
  const body = `seaxx://comment/${postId}/${commentId}`;
  if (parseChatContent(body).kind !== 'comment') throw Error('评论链接无效。');
  return body;
}
