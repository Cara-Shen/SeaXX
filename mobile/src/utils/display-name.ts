// Shared neutral nickname, not an account identifier or a uniqueness guarantee.
export const DEFAULT_DISPLAY_NAME = 'xx';

export function displayNameOrDefault(...candidates: unknown[]): string {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return DEFAULT_DISPLAY_NAME;
}
