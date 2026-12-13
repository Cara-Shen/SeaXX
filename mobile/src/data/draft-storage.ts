import Storage from 'expo-sqlite/kv-store';
import { Directory, File, Paths } from 'expo-file-system';
import { draftId, draftOwner, draftSummary, newDraftId, readSavedDraft, type SavedDraft } from '@/utils/saved-drafts';
import { publishImages } from '@/utils/publish-draft';
import type { EditablePostImage } from './image-edit';

const prefix = (owner: string) => `seaxx-draft-v1:${draftOwner(owner)}:`;
const key = (owner: string, id: string) => prefix(owner) + draftId(id);
const folder = (owner: string, id: string) => new Directory(Paths.document, 'seaxx-drafts-v1', draftOwner(owner), draftId(id));
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> { const next = queue.then(fn); queue = next.catch(() => {}); return next; }

export const draftStorage = {
  async list(owner: string) {
    const keys = (await Storage.getAllKeys()).filter(value => value.startsWith(prefix(owner)));
    const records = await Promise.all(keys.map(async value => readSavedDraft(JSON.parse((await Storage.getItem(value))!), owner)));
    return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(draftSummary);
  },
  async get(owner: string, id: string) {
    const raw = await Storage.getItem(key(owner, id));
    if (!raw) throw Error('草稿不存在或已删除。');
    const record = readSavedDraft(JSON.parse(raw), owner);
    const images = publishImages(record.form);
    if (images.some(image => !new File(image.uri).exists || (image.originalImage && !new File(image.originalImage.uri).exists))) throw Error('草稿图片无法读取；原草稿仍保留，请检查本机存储。');
    return record;
  },
  save(record: SavedDraft) {
    return serial(async () => {
      const safe = readSavedDraft(record, record.ownerId);
      const previous = await Storage.getItem(key(safe.ownerId, safe.id));
      const old = previous ? publishImages(readSavedDraft(JSON.parse(previous), safe.ownerId).form) : [];
      const directory = new Directory(folder(safe.ownerId, safe.id), newDraftId());
      directory.create({ intermediates: true });
      try {
        const images = publishImages(safe.form);
        const stored = images.map((image, index): EditablePostImage => {
          const copy = (uri: string, name: string) => {
            if (!/^(file|content):\/\//.test(uri)) throw Error('只能保存本机选择的草稿图片。');
            const target = new File(directory, name); new File(uri).copy(target); return target.uri;
          };
          return { ...image, uri: copy(image.uri, `image-${index}`),
            ...(image.originalImage ? { originalImage: { ...image.originalImage, uri: copy(image.originalImage.uri, `original-${index}`) } } : {}) };
        });
        safe.form = { ...safe.form, selectedImage: stored[0] ?? null, ...(safe.form.selectedImages ? { selectedImages: stored } : {}) };
        // Metadata is committed only after all selected/original images exist. The old record
        // remains authoritative on a copy/quota error.
        await Storage.setItem(key(safe.ownerId, safe.id), JSON.stringify(safe));
      } catch (error) { if (directory.exists) directory.delete(); throw error; }
      if (previous) {
        for (const uri of old.flatMap(image => [image.uri, image.originalImage?.uri])) {
          if (uri?.startsWith(folder(safe.ownerId, safe.id).uri.replace(/\/+$/, '') + '/')) { try { const file = new File(uri); if (file.exists) file.delete(); } catch { /* saved; stale local copy cleanup may wait */ } }
        }
      }
      return safe;
    });
  },
  remove(owner: string, id: string) {
    return serial(async () => {
      await Storage.removeItem(key(owner, id));
      const directory = folder(owner, id);
      if (directory.exists) directory.delete();
    });
  },
  markPublication(owner: string, id: string, publication: NonNullable<SavedDraft['publication']>) {
    return serial(async () => {
      const raw = await Storage.getItem(key(owner, id));
      if (!raw) throw Error('原草稿无法确认，暂不更改发布记录。');
      const record = readSavedDraft(JSON.parse(raw), owner);
      await Storage.setItem(key(owner, id), JSON.stringify({ ...record, publication }));
    });
  },
};
