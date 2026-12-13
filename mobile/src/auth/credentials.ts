import { recoveryEmailError } from './password-recovery.ts';

export type CredentialMode = 'signIn' | 'signUp';

export function isInvalidCredentials(error: { code?: string; message?: string }) {
  return error.code === 'invalid_credentials' || error.message === 'Invalid login credentials';
}

// Auth answers these only when the signed-in user or its session no longer exists.
export function isAccountGone(error: { code?: string } | null | undefined) {
  return ['user_not_found', 'session_not_found', 'refresh_token_not_found'].includes(error?.code ?? '');
}

// Translate stable Auth codes, not arbitrary server text or credential details.
export function credentialErrorMessage(error: { code?: string; message?: string; status?: number }, mode: CredentialMode) {
  if (error.status === 429 || ['over_request_rate_limit', 'over_email_send_rate_limit'].includes(error.code ?? '')) return '操作太频繁，请稍后再试。';
  if (isInvalidCredentials(error)) return '邮箱或密码不正确，请检查后重试。';
  if (error.code === 'email_not_confirmed') return '请先在邮箱中完成验证，再回来登录。';
  if (error.code === 'weak_password') return '密码不符合要求，请使用更强的密码。';
  if (error.code === 'email_address_invalid') return '请输入有效的邮箱地址。';
  if (error.status === 0) return '暂时无法连接，请检查网络后重试。';
  return mode === 'signIn' ? '暂时无法登录，请稍后重试。' : '暂时无法注册，请稍后重试；如已有账户，请尝试登录。';
}

export function prepareCredentials(mode: CredentialMode, email: string, password: string, displayName: string) {
  const emailError = recoveryEmailError(email);
  if (emailError) throw new Error(emailError);
  if (password.length < 8) throw new Error('密码至少需要 8 位。');
  // Blank is intentional: only the server can allocate a unique number/name.
  const name = displayName.trim();
  if (mode === 'signUp' && Array.from(name).length > 80) {
    throw new Error('昵称不能超过 80 个字。');
  }
  // Password whitespace may be intentional; never trim or otherwise rewrite it.
  return { mode, email: email.trim(), password, displayName: name };
}
