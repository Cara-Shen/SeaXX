import type { EditablePostImage } from '../data/image-edit';
import { emptyPublishDraft, publishImages, MAX_POST_IMAGES, type PublishDraft, type PublishMode } from './publish-draft.ts';
import type { PublicationReference } from './publication-confirmation';
import { parseBodyReferences, validBodyReferences } from './body-references.ts';
import { normalizeTag, tagKey } from './topic-tags.ts';

export type SavedDraft = {
  version: 1; id: string; ownerId: string; mode: PublishMode; updatedAt: string;
  form: PublishDraft<EditablePostImage>;
  publication?: { reference?: PublicationReference; published?: boolean };
};
export const draftOwner = (owner: string) => {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(owner)) throw Error('无法确认草稿所属账户。');
  return owner;
};
export const draftId = (id: string) => {
  if (!/^[a-z0-9-]{8,80}$/.test(id)) throw Error('草稿编号无效。');
  return id;
};
export const newDraftId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
function imageMetadata(image: EditablePostImage) {
  // Picker File/EXIF/asset objects are not durable metadata. The platform
  // adapter stores the actual bytes once, separately from this small record.
  const fields = ['mimeType', 'fileName', 'fileSize', 'type'] as const;
  return { uri: image.uri, width: image.width, height: image.height,
    ...Object.fromEntries(fields.filter(key => key in image).map(key => [key, image[key]])) };
}
export function readSavedDraft(value: unknown, owner: string): SavedDraft {
  const record = value as SavedDraft;
  if (!record || record.version !== 1 || record.ownerId !== draftOwner(owner) || !['post', 'event'].includes(record.mode)
    || !Number.isFinite(Date.parse(record.updatedAt)) || !record.form) throw Error('草稿无法读取，原记录未更改。');
  draftId(record.id);
  const base = emptyPublishDraft<EditablePostImage>();
  for (const key of ['title', 'body', 'startsAt', 'locationName', 'region', 'onlineUrl', 'registrationUrl'] as const) {
    if (typeof record.form[key] !== 'string') throw Error('草稿内容不完整，原记录未更改。');
  }
  if (record.form.title.length > 160 || record.form.body.length > 30000) throw Error('草稿文字超出限制。');
  if (record.form.mentionsRequested !== undefined && typeof record.form.mentionsRequested !== 'boolean') throw Error('草稿提及信息无效，原记录未更改。');
  if (record.form.visibility !== undefined && !['public', 'only_me'].includes(record.form.visibility)) throw Error('草稿可见范围无效，原记录未更改。');
  if (record.mode === 'event' && record.form.visibility === 'only_me') throw Error('活动草稿可见范围无效，原记录未更改。');
  if (record.publication?.reference?.visibility !== undefined && (record.publication.reference.visibility !== 'only_me' || record.mode !== 'post' || record.publication.reference.eventId)) throw Error('待核对发布信息无效，原记录未更改。');
  if (record.form.coverText !== undefined && (typeof record.form.coverText !== 'string' || record.form.coverText.length > 160)) throw Error('草稿封面文案无法读取，原记录未更改。');
  if (!['in_person', 'online', 'hybrid'].includes(record.form.eventFormat)) throw Error('草稿活动形式无效。');
  if (record.form.selectedImage && (!record.form.selectedImage.uri || !Number.isFinite(record.form.selectedImage.width) || !Number.isFinite(record.form.selectedImage.height))) throw Error('草稿图片信息不完整。');
  if (record.form.selectedImages !== undefined && !Array.isArray(record.form.selectedImages)) throw Error('草稿图片信息不完整，原记录未更改。');
  const images = publishImages(record.form);
  if (!Array.isArray(images) || images.length > MAX_POST_IMAGES || images.some(image => !image || !image.uri || !Number.isSafeInteger(image.width) || image.width <= 0 || !Number.isSafeInteger(image.height) || image.height <= 0)) throw Error('草稿图片信息不完整，原记录未更改。');
  const cleanImages = images.map(image => ({ ...imageMetadata(image), ...(image.imageEdit ? { imageEdit: { ...image.imageEdit } } : {}), ...(image.originalImage ? { originalImage: imageMetadata(image.originalImage) } : {}) }));
  if (record.form.references !== undefined && (!Array.isArray(record.form.references) || validBodyReferences(record.form.body, record.form.references).length !== record.form.references.length)) throw Error('草稿引用信息无效，原记录未更改。');
  if (record.form.tagHints !== undefined && (!Array.isArray(record.form.tagHints) || record.form.tagHints.length > 5 || record.form.tagHints.some(label => typeof label !== 'string' || normalizeTag(label) !== label) || new Set(record.form.tagHints.map(tagKey)).size !== record.form.tagHints.length)) throw Error('草稿标签信息无效，原记录未更改。');
  return { ...record, form: { ...base, ...record.form, selectedImage: cleanImages[0] ?? null,
    ...(record.form.selectedImages ? { selectedImages: cleanImages } : {}) } };
}
export function draftSummary(record: SavedDraft) {
  const images = publishImages(record.form);
  const body = parseBodyReferences(record.form.body).text.trim();
  const coverText = record.form.coverText?.trim();
  const heading = record.form.title.trim() || coverText;
  const firstLine = Array.from(body.split('\n')[0]).slice(0, 60).join('');
  const title = heading || firstLine || (images.length ? `${images.length} 张照片` : record.mode === 'event' ? '未命名活动' : '未命名动态');
  const rest = body.startsWith(title) ? body.slice(title.length).trim() : body;
  return { id: record.id, mode: record.mode, updatedAt: record.updatedAt,
    thumbnail: images[0]?.uri, count: images.length, coverStyle: record.form.coverStyle,
    coverText: coverText || record.form.title.trim() || firstLine, title,
    excerpt: Array.from(rest).slice(0, 120).join(''), hasImage: images.length > 0, publication: record.publication };
}
export type DraftSummary = ReturnType<typeof draftSummary> & { previewBlob?: Blob };
