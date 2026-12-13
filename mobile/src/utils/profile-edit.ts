export type ProfileDraft = {
  displayName: string; roleTitle: string; region: string; industry: string; bio: string; expertiseSummary: string; avatarPath: string;
  companyName?: string; companyPublic?: boolean; companyEnabled?: boolean;
};

const fields = ['displayName', 'roleTitle', 'region', 'industry', 'bio', 'expertiseSummary', 'avatarPath'] as const;

export function normalizeProfileDraft(profile: ProfileDraft): ProfileDraft {
  const draft: ProfileDraft = { ...profile, ...Object.fromEntries(fields.map((field) => [field, profile[field].trim()])) };
  if (profile.companyEnabled !== undefined) draft.companyEnabled = profile.companyEnabled;
  if (profile.companyName !== undefined) draft.companyName = profile.companyName.trim();
  if (profile.companyPublic !== undefined) draft.companyPublic = Boolean(draft.companyName && profile.companyPublic);
  return draft;
}

export function hasUnsavedProfileEdit(original: ProfileDraft, draft: ProfileDraft) {
  return fields.some((field) => original[field].trim() !== draft[field].trim())
    || (original.companyName ?? '').trim() !== (draft.companyName ?? '').trim()
    || Boolean(original.companyPublic) !== Boolean(draft.companyPublic);
}

export function prepareProfileEdit(profile: ProfileDraft) {
  const draft = normalizeProfileDraft(profile);
  if (!draft.displayName) throw new Error('显示名称不能为空。');
  if (Array.from(draft.displayName).length > 80) throw new Error('显示名称不能超过 80 个字。');
  if (Array.from(draft.bio).length > 1200) throw new Error('个人简介不能超过 1200 个字。');
  if (Array.from(draft.expertiseSummary).length > 1200) throw new Error('经验简介不能超过 1200 个字。');
  if (Array.from(draft.companyName ?? '').length > 120) throw new Error('公司名称不能超过 120 个字。');
  return draft;
}

type SavedProfileRow = {
  id: string; display_name: string; role_title: string | null; region: string | null;
  industry: string | null; bio: string | null; expertise_summary: string | null; avatar_path: string | null;
  company_name?: string; company_public?: boolean;
};

export function confirmProfileUpdate(profileId: string, row: SavedProfileRow | null): ProfileDraft {
  if (!row || row.id !== profileId) throw new Error('个人资料未保存，请重新登录后再试。');
  return {
    displayName: row.display_name,
    roleTitle: row.role_title ?? '',
    region: row.region ?? '',
    industry: row.industry ?? '',
    bio: row.bio ?? '',
    avatarPath: row.avatar_path ?? '',
    expertiseSummary: row.expertise_summary ?? '',
    ...(row.company_name !== undefined ? { companyName: row.company_name, companyPublic: Boolean(row.company_public), companyEnabled: true } : {}),
  };
}

export function requireSignOutSuccess(result: { error: string | null }) {
  if (result.error) throw new Error('退出失败，请稍后再试。未保存的修改仍保留。');
}
