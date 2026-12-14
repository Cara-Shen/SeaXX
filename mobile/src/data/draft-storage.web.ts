import { publishImages } from '@/utils/publish-draft';
import { draftId, draftOwner, draftSummary, readSavedDraft, type SavedDraft } from '@/utils/saved-drafts';

type Row = { key: string; record: SavedDraft; image?: Blob; original?: Blob; images?: { image: Blob; original?: Blob }[] };
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('seaxx-drafts-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts', { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(Error('无法打开本机草稿箱，请检查浏览器存储权限。'));
  });
}
async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try { return await new Promise<T>((resolve, reject) => {
    const tx = db.transaction('drafts', mode), request = action(tx.objectStore('drafts'));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () => reject(Error('本机草稿保存失败，原草稿未更改。请检查存储空间。'));
  }); } finally { db.close(); }
}
const key = (owner: string, id: string) => `${draftOwner(owner)}:${draftId(id)}`;
const imageBlob = async (uri: string) => {
  if (!/^(blob:|data:image\/)/.test(uri)) throw Error('只能保存本机选择的草稿图片。');
  const response = await fetch(uri);
  if (!response.ok) throw Error('无法读取草稿图片，原内容仍保留。');
  return response.blob();
};
const dataUri = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(Error('草稿图片读取失败。')); reader.readAsDataURL(blob);
});
export const draftStorage = {
  async list(owner: string) {
    draftOwner(owner);
    const rows = await transaction<Row[]>('readonly', store => store.getAll(IDBKeyRange.bound(`${owner}:`, `${owner}:\uffff`)));
    return rows.filter(row => row.record.ownerId === owner).map(row => ({
      ...draftSummary(readSavedDraft(row.record, owner)), previewBlob: row.images?.[0]?.image ?? row.image,
    })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async get(owner: string, id: string) {
    const row = await transaction<Row | undefined>('readonly', store => store.get(key(owner, id)));
    if (!row) throw Error('草稿不存在或已删除。');
    const record = readSavedDraft(row.record, owner), images = publishImages(record.form);
    const blobs = row.images ?? (row.image ? [{ image: row.image, original: row.original }] : []);
    if (images.length !== blobs.length) throw Error('草稿图片无法读取，原记录仍保留。');
    const restored = await Promise.all(images.map(async (image, index) => {
      const blob = blobs[index];
      if (!blob.image || (image.originalImage && !blob.original)) throw Error('草稿图片无法读取，原记录仍保留。');
      return { ...image, uri: await dataUri(blob.image),
        ...(image.originalImage ? { originalImage: { ...image.originalImage, uri: await dataUri(blob.original!) } } : {}) };
    }));
    record.form = { ...record.form, selectedImage: restored[0] ?? null, ...(record.form.selectedImages ? { selectedImages: restored } : {}) };
    return record;
  },
  async save(input: SavedDraft) {
    const record = readSavedDraft(input, input.ownerId), images = publishImages(record.form);
    const row: Row = { key: key(record.ownerId, record.id), record };
    // Read all bytes before the single IndexedDB commit; never partially replace
    // an existing draft if a later image is missing or storage is full.
    row.images = [];
    for (const image of images) row.images.push({ image: await imageBlob(image.uri), ...(image.originalImage ? { original: await imageBlob(image.originalImage.uri) } : {}) });
    const metadata = images.map((image, index) => ({ ...image, uri: `stored-image-${index}`,
      ...(image.originalImage ? { originalImage: { ...image.originalImage, uri: `stored-original-${index}` } } : {}) }));
    record.form = { ...record.form, selectedImage: metadata[0] ?? null, ...(record.form.selectedImages ? { selectedImages: metadata } : {}) };
    await transaction('readwrite', store => store.put(row));
    return input;
  },
  async remove(owner: string, id: string) { await transaction('readwrite', store => store.delete(key(owner, id))); },
  async markPublication(owner: string, id: string, publication: NonNullable<SavedDraft['publication']>) {
    const db = await open();
    try { await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite'), store = tx.objectStore('drafts'), request = store.get(key(owner, id));
      request.onsuccess = () => {
        if (!request.result) { tx.abort(); return; }
        const row: Row = request.result;
        readSavedDraft(row.record, owner); row.record.publication = publication; store.put(row);
      };
      tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(Error('草稿发布记录未确认，请勿重复发布。'));
    }); } finally { db.close(); }
  },
};
