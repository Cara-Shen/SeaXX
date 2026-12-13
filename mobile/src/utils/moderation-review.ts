export function reviewAge(created: string, now: number) {
  const hours = (now - Date.parse(created)) / 3_600_000;
  return { urgent: hours > 18, label: hours >= 24 ? '已超过 24 小时' : '剩余 ' + Math.ceil(24 - hours) + ' 小时' };
}
export function reviewChoices(kind: string, canSuspend: boolean) {
  const content = ['post', 'comment', 'direct', 'group_message'].includes(kind);
  const choices: { action: 'dismiss' | 'remove' | 'remove_and_suspend'; label: string }[] = [{ action: 'dismiss', label: '不违规，驳回举报' }];
  if (content) choices.push({ action: 'remove', label: '移除内容' });
  if (canSuspend) choices.push({ action: 'remove_and_suspend', label: content ? '移除内容并暂停账号' : '暂停账号' });
  return choices;
}
