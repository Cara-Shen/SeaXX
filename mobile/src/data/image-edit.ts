import type { ImagePickerAsset } from 'expo-image-picker';
import { imageEditGeometry, type ImageEdit } from '@/utils/image-edit';
import { validatePostImageSelection } from '@/utils/post-image';
import { canProcessPostImage, imageEditUpdateMessage } from '@/data/image-edit-capability';

export type EditablePostImage = ImagePickerAsset & { originalImage?: ImagePickerAsset; imageEdit?: ImageEdit; storagePath?: string };

// No upload or album overwrite. Keep the original for subsequent re-edit/reset.
// Lazy loading lets an older development binary keep ordinary photo publishing.
export async function applyPostImageEdit(image: EditablePostImage, edit: ImageEdit): Promise<EditablePostImage> {
  const original = image.originalImage ?? image;
  const { turns, rect } = imageEditGeometry(original.width, original.height, edit);
  if (!turns && edit.crop === 'original') return original;
  if (image.imageEdit && JSON.stringify(image.imageEdit) === JSON.stringify(edit)) return image;
  // A throwing dynamic native import can still trigger Metro's error overlay.
  if (!canProcessPostImage()) throw new Error(imageEditUpdateMessage);
  let module: typeof import('expo-image-manipulator');
  try { module = await import('expo-image-manipulator'); }
  catch { throw new Error(imageEditUpdateMessage); }
  const context = module.ImageManipulator.manipulate(original.uri);
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | undefined;
  try {
    if (turns) context.rotate(turns * 90);
    if (edit.crop !== 'original') context.crop(rect);
    rendered = await context.renderAsync();
    // PNG preserves transparency and avoids accumulating JPEG loss across edits.
    const result = await rendered.saveAsync({ format: module.SaveFormat.PNG });
    const next: EditablePostImage = { uri: result.uri, width: result.width, height: result.height,
      type: 'image', mimeType: 'image/png', originalImage: original, imageEdit: { ...edit } };
    validatePostImageSelection(next);
    return next;
  } finally { rendered?.release(); context.release(); }
}
