export const policyVersion = '1';
export const supportEmail = ''; // TODO(Cara): publish the support and appeals email.
export const policies = [
  { key: 'community', title: '社区规则', url: '', // TODO(Cara): public community rules URL.
    paragraphs: ['请尊重他人。禁止骚扰、威胁、仇恨歧视、色情、诈骗、违法交易、侵权、垃圾广告，以及公开他人隐私。', '可以举报违规内容或拉黑用户。举报提交后由管理员人工处理，处理目标为 24 小时。管理员可移除违规内容或暂停账号。'] },
  { key: 'terms', title: '用户协议', url: '', // TODO(Cara): public user agreement URL.
    paragraphs: ['使用 SeaXX 发布内容或与他人互动时，你对自己发布的内容负责，并同意遵守社区规则。', 'SeaXX 禁止发布违规内容和骚扰用户，可经人工审核移除内容或暂停账号。你可以通过设置中的「联系我们」提出申诉。'] },
  { key: 'privacy', title: '隐私政策', url: '', // TODO(Cara): public privacy policy URL.
    paragraphs: ['SeaXX 使用注册邮箱、账号资料、帖子、图片、评论、聊天、互动、浏览计数、拉黑和举报记录提供社区、推荐与安全功能。数据存储使用 Supabase。', '私信没有端到端加密。举报具体私信或群消息时，管理员可查看该条和前后各最多五条消息。整段会话举报只提供举报理由、状态与已知被举报人。举报人身份不在审核详情中显示。', '在设置中注销账号会删除帖子和上传的图片。评论、私信和群聊发言默认以「已注销用户」保留，你也可在注销时选择删除。审核操作与规则同意记录保留对注销资料的匿名引用。'] },
] as const;
