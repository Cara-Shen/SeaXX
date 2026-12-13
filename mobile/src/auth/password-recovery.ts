export const recoveryLinkError = '链接无效或已过期，请重新申请找回密码。';
export const recoveryNetworkError = '暂时无法连接，请检查网络后重试。';
export const recoveryCooldownMs = 60_000;
const recoveryWindowMs = 10 * 60_000;

type AuthError = { code?: string; status?: number } | null;
type UserResult = { data: { user: { id: string } | null }; error: AuthError };
type RecoveryAuth = {
  resetPasswordForEmail: (email: string, options: { redirectTo: string }) => Promise<{ error: AuthError }>;
  getUser: (jwt?: string) => Promise<UserResult>;
  setSession: (tokens: { access_token: string; refresh_token: string }) => Promise<{
    data: { session: { user: { id: string } } | null }; error: AuthError;
  }>;
  updateUser: (attributes: { password: string }) => Promise<UserResult>;
};

export function recoveryEmailError(email: string): string | undefined {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 254
    ? undefined : '请输入有效的邮箱地址。';
}

export function recoveryPasswordErrors(password: string, confirmation: string) {
  return {
    password: password.length < 8 ? '密码至少需要 8 位。' : undefined,
    confirmation: confirmation !== password ? '两次输入的密码不一致。' : undefined,
  };
}

type RecoveryLink =
  | { kind: 'missing' | 'invalid' }
  | { kind: 'tokens'; access_token: string; refresh_token: string };

// This is a UI flow guard, not an authorization boundary. Supabase verifies the tokens/user.
// Match only the existing implicit recovery callback; do not treat signup/login links as recovery.
export function parseRecoveryLink(value: string | null): RecoveryLink {
  if (!value) return { kind: 'missing' };
  try {
    const url = new URL(value);
    const path = url.pathname.replace(/\/$/, '');
    const destination = ['http:', 'https:'].includes(url.protocol)
      ? path === '/reset-password'
      : url.protocol === 'seaxx:' && (
          (url.hostname === 'reset-password' && path === '') ||
          (url.hostname === '' && path === '/reset-password')
        );
    if (!destination || url.username || url.password) return { kind: 'invalid' };
    const params = new URLSearchParams(url.hash.slice(1));
    if (url.search || params.has('error') || params.has('error_code')) return { kind: 'invalid' };
    if (!url.hash) return { kind: 'missing' };
    const keys = ['type', 'access_token', 'refresh_token'];
    if (keys.some((key) => params.getAll(key).length !== 1) || params.get('type') !== 'recovery') return { kind: 'invalid' };
    const access_token = params.get('access_token')!;
    const refresh_token = params.get('refresh_token')!;
    if (!access_token || !refresh_token || /\s/.test(access_token + refresh_token)) return { kind: 'invalid' };
    return { kind: 'tokens', access_token, refresh_token };
  } catch {
    return { kind: 'invalid' };
  }
}

function requestError(error: Exclude<AuthError, null>) {
  if (error.status === 429 || ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(error.code ?? '')) {
    return '请求过于频繁，请稍后再试。';
  }
  return '暂时无法发送找回邮件，请稍后重试。';
}

export function createPasswordRecovery(auth: RecoveryAuth, now = Date.now) {
  let ticket: { userId: string; expiresAt: number } | null = null;
  let generation = 0;
  let requesting = false;
  let updating = false;
  let nextRequestAt = 0;
  const clear = () => { ticket = null; generation += 1; };
  return {
    clear,
    observeUser(userId: string | null) {
      if (ticket && ticket.userId !== userId) clear();
    },
    async request(email: string, redirectTo: string): Promise<{ error: string | null; retryAt?: number }> {
      const invalid = recoveryEmailError(email);
      if (invalid) return { error: invalid };
      if (requesting || now() < nextRequestAt) return { error: '请稍候再发送。', retryAt: nextRequestAt };
      requesting = true;
      try {
        const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo });
        if (error) {
          if (error.status === 429) nextRequestAt = now() + recoveryCooldownMs;
          return { error: requestError(error), retryAt: nextRequestAt };
        }
        nextRequestAt = now() + recoveryCooldownMs;
        // Always use the same success UI, whether an account exists or not.
        return { error: null, retryAt: nextRequestAt };
      } catch {
        return { error: recoveryNetworkError };
      } finally {
        requesting = false;
      }
    },
    async accept(url: string | null): Promise<{ error: string | null }> {
      clear();
      const attempt = generation;
      const parsed = parseRecoveryLink(url);
      if (parsed.kind !== 'tokens') return { error: recoveryLinkError };
      try {
        // Validate with Auth before replacing an existing user's session.
        const verified = await auth.getUser(parsed.access_token);
        if (verified.error || !verified.data.user || attempt !== generation) return { error: recoveryLinkError };
        const { data, error } = await auth.setSession({ access_token: parsed.access_token, refresh_token: parsed.refresh_token });
        if (error || !data.session || data.session.user.id !== verified.data.user.id || attempt !== generation) {
          return { error: recoveryLinkError };
        }
        ticket = { userId: verified.data.user.id, expiresAt: now() + recoveryWindowMs };
        return { error: null };
      } catch {
        return { error: recoveryNetworkError };
      }
    },
    async update(password: string, confirmation: string): Promise<{ error: string | null }> {
      const errors = recoveryPasswordErrors(password, confirmation);
      if (errors.password || errors.confirmation) return { error: errors.password ?? errors.confirmation ?? null };
      if (!ticket || now() >= ticket.expiresAt) { clear(); return { error: recoveryLinkError }; }
      if (updating) return { error: '正在更新，请稍候。' };
      updating = true;
      const currentTicket = ticket;
      try {
        const verified = await auth.getUser();
        if (verified.error || verified.data.user?.id !== currentTicket.userId || ticket !== currentTicket || now() >= currentTicket.expiresAt) {
          clear();
          return { error: recoveryLinkError };
        }
        const { data, error } = await auth.updateUser({ password });
        if (error) {
          if (error.code === 'same_password') return { error: '新密码不能与原密码相同。' };
          if (error.code === 'weak_password') return { error: '密码不符合要求，请使用更强的密码。' };
          return { error: '暂时无法更新密码，请重试；若仍失败，请重新申请找回。' };
        }
        if (!data.user || data.user.id !== currentTicket.userId) { clear(); return { error: recoveryLinkError }; }
        clear();
        return { error: null };
      } catch {
        return { error: recoveryNetworkError };
      } finally {
        updating = false;
      }
    },
  };
}
