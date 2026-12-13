export const filteredContentMessage = '内容包含不允许发布的词语，请修改';
export function isFiltered(error: unknown) {
  return !!error && typeof error === 'object' && 'code' in error && error.code === 'SX002';
}
