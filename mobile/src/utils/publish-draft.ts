import type { CoverStyle } from './cover-style';
import { parseBodyReferences, type BodyReference } from './body-references.ts';
export type PublishMode = 'post' | 'event';
export type PublishDraft<Image = unknown> = {
  title: string; body: string; selectedImage: Image | null; topicCode: string; tagIds: string[];
  selectedImages?: Image[];
  coverStyle?: CoverStyle;
  coverText?: string;
  placeId?: string;
  mentionsRequested?: boolean;
  visibility?: 'public' | 'only_me';
  references?: BodyReference[];
  tagHints?: string[]; // Parser hints for explicitly selected spaced labels, not metadata to auto-add.
  manualTopicCode: string; customLabels: string[]; tagInput: string;
  startsAt: string; eventFormat: 'in_person' | 'online' | 'hybrid'; locationName: string;
  region: string; onlineUrl: string; registrationUrl: string;
};

export function emptyPublishDraft<Image = unknown>(topicCode = ''): PublishDraft<Image> {
  return { title: '', body: '', selectedImage: null, topicCode, tagIds: [], manualTopicCode: '', customLabels: [], tagInput: '', startsAt: '', eventFormat: 'in_person', locationName: '', region: '', onlineUrl: '', registrationUrl: '' };
}

export function hasPublishDraft(draft: PublishDraft, defaultTopicCode: string) {
  return Boolean(draft.placeId || draft.title.trim() || draft.body.trim() || draft.selectedImage || draft.coverStyle || draft.coverText?.trim() || draft.visibility === 'only_me' || draft.tagIds.length || draft.customLabels.length || draft.tagInput.trim() || draft.manualTopicCode
    || (draft.topicCode && draft.topicCode !== defaultTopicCode) || draft.startsAt.trim()
    || draft.eventFormat !== 'in_person' || draft.locationName.trim() || draft.region.trim()
    || draft.onlineUrl.trim() || draft.registrationUrl.trim());
}

export function derivePublishTitle(body: string) {
  const cleanBody = parseBodyReferences(body).text.trim();
  const openingLine = cleanBody.split(/\r?\n/, 1)[0].trim();
  // Short greetings/headings should not make an otherwise valid body unpublishable.
  const source = Array.from(openingLine).length >= 4 ? openingLine : cleanBody.replace(/\s+/gu, ' ');
  return Array.from(source).slice(0, 160).join('').trim();
}

export function preparePublishText(title: string, body: string) {
  const cleanBody = body.trim();
  const bodyLength = Array.from(cleanBody).length;
  if (bodyLength < 4) throw new Error('至少写 4 个字。');
  if (bodyLength > 30000) throw new Error('正文不能超过 30000 个字。');
  const derivedTitle = title.trim() || derivePublishTitle(cleanBody);
  if (Array.from(derivedTitle).length < 4) throw new Error('标题或正文开头至少需要 4 个字。');
  if (Array.from(derivedTitle).length > 160) throw new Error('标题不能超过 160 个字。');
  return { title: derivedTitle, body: cleanBody };
}

export function createSingleFlight() {
  let busy = false;
  return {
    get busy() { return busy; },
    async run<Result>(operation: () => Promise<Result>): Promise<Result | undefined> {
      if (busy) return undefined;
      busy = true;
      try { return await operation(); } finally { busy = false; }
    },
  };
}

export const MAX_POST_IMAGES = 9;
export function publishImages<Image>(draft: Pick<PublishDraft<Image>, 'selectedImage' | 'selectedImages'>): Image[] {
  return draft.selectedImages ?? (draft.selectedImage ? [draft.selectedImage] : []);
}
