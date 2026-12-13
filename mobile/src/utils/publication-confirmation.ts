export type PublicationReference = { postId: string; eventId?: string; visibility?: 'only_me' };

export class PublicationUnconfirmedError extends Error {
  readonly reference: PublicationReference;
  constructor(reference: PublicationReference) {
    super('发布结果尚未确认，内容和图片已保留。请点“核对发布结果”，不要重复发布。');
    this.name = 'PublicationUnconfirmedError';
    this.reference = reference;
  }
}

// A failed HTTP response is not a rollback. Re-read the exact owned records;
// never delete media or repeat creation when the final publication is uncertain.
export async function confirmPublication(
  reference: PublicationReference,
  write: () => Promise<void>,
  read: () => Promise<boolean>,
): Promise<void> {
  try { await write(); }
  catch {
    try { if (await read()) return; } catch { /* Still unconfirmed. */ }
    throw new PublicationUnconfirmedError(reference);
  }
}
