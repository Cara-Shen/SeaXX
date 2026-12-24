import { filteredContentMessage, isFiltered } from '@/utils/moderation';
import { fetch as expoFetch } from 'expo/fetch';

import { supabase } from './supabase';
import { prepareEventDetails, type EventDetailsInput } from '@/utils/event-discovery';
import { preparePostEdit, type PostTaxonomyInput } from '@/utils/post-edit';
import { confirmProfileUpdate, prepareProfileEdit } from '@/utils/profile-edit';
import { prepareTagSelection } from '@/utils/topic-tags';
import { persistSavedState, prepareComment } from '@/utils/post-interactions';
import { profileAvatarCache, requireOwnedAvatarPath } from '@/utils/profile-avatar';
import { confirmPublication, type PublicationReference } from '@/utils/publication-confirmation';
import { companyRepository } from './company-repository';
import { isCoverStyle, prepareCoverText, type CoverStyle } from '@/utils/cover-style';
import { readCoverPresentation } from '@/utils/read-cover-presentation';
import { inspectPostImageBytes, validatePostImageSelection } from '@/utils/post-image';
import { displayNameOrDefault } from '@/utils/display-name';
import { parseBodyReferences } from '@/utils/body-references';
import { postMediaRepository } from './post-media-repository';
import { ownedPostsRepository } from './owned-posts-repository';
import type { PostVisibility } from '@/utils/owned-posts';
import { socialRepository } from './social-repository';
import { MAX_POST_IMAGES } from '@/utils/publish-draft';
import { requestOnce } from '@/utils/request-once';

export type ContentType = 'experience' | 'question' | 'pitfall' | 'industry_update' | 'resource_recommendation';

export type TopicOption = {
  code: string;
  label: string;
};

export type TagOption = {
  id: string;
  slug: string;
  label: string;
  dimension?: string;
  labelUnavailable?: boolean;
};

export type OwnedPostTaxonomy = PostTaxonomyInput & { topicLabel: string; tags: TagOption[] };

export type PublishPostInput = {
  contentType: ContentType;
  topicCode: string;
  title: string;
  body: string;
  tagIds: string[];
  customLabels?: string[];
  sourceUrl?: string;
  sourcePublishedOn?: string;
  relationshipDisclosure?: string;
  image?: PublishImage;
  images?: PublishImage[];
  coverStyle?: CoverStyle;
  coverText?: string;
  mentionsEnabled?: boolean;
  visibility?: PostVisibility;
  managementEnabled?: boolean;
};

export type PublishImage = {
  uri: string;
  fileSize?: number;
  fileName?: string | null;
  mimeType?: string | null;
  width?: number;
  height?: number;
};

function inputImages(input: { images?: PublishImage[]; image?: PublishImage }): PublishImage[] {
  const images = input.images ?? (input.image ? [input.image] : []);
  if (!Array.isArray(images) || images.length > MAX_POST_IMAGES) throw Error(`最多选择 ${MAX_POST_IMAGES} 张图片。`);
  images.forEach(validatePostImageSelection); return images;
}
async function readPostImage(image: PublishImage) {
  const response = await expoFetch(image.uri);
  if (!response.ok) throw Error('无法读取所选图片，内容仍保留。');
  const data = await response.arrayBuffer(); return { data, ...inspectPostImageBytes(data) };
}
async function uploadPostImages(authorId: string, postId: string, images: PublishImage[], title: string, first?: Awaited<ReturnType<typeof readPostImage>>) {
  const db = client(), rows = [];
  // Serialize reads/uploads so a nine-photo post doesn't hold nine decoded or
  // 100-MB buffers in memory. Publish only after all metadata has been saved.
  for (const [index, image] of images.entries()) {
    const { data, mimeType, extension } = index === 0 && first ? first : await readPostImage(image);
    const path = `${authorId}/${postId}/image-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const { error } = await requestOnce(() => db.storage.from('post-media').upload(path, data, { contentType: mimeType, upsert: false }));
    if (error) throw Error('图片上传未完成，内容仍保留，请检查网络。');
    rows.push({ post_id: postId, storage_path: path, media_kind: 'image', mime_type: mimeType,
      width: image.width || null, height: image.height || null, sort_order: index, alt_text: title.trim() });
  }
  return rows;
}

export type EventFormat = 'online' | 'in_person' | 'hybrid';

export type PublishEventInput = EventDetailsInput & {
  topicCode: string;
  title: string;
  body: string;
  tagIds: string[];
  customLabels?: string[];
  image?: PublishImage;
  images?: PublishImage[];
  coverStyle?: CoverStyle;
  coverText?: string;
  mentionsEnabled?: boolean;
};

export type PostComment = {
  deleted?: boolean;
  id: string;
  authorId?: string;
  body: string;
  author: string;
  createdAt: string;
  parentId?: string;
  replyToId?: string;
};

export type AccountProfile = {
  displayName: string;
  roleTitle: string;
  region: string;
  industry: string;
  bio: string;
  avatarPath: string;
  expertiseSummary: string;
  companyName?: string;
  companyPublic?: boolean;
  companyEnabled?: boolean;
};

export type AccountSummary = {
  posts: number;
  saves: number;
};

export type AccountPost = {
  id: string;
  title: string;
  meta: string;
  bodyPreview?: string;
  authorId?: string;
  author?: string;
  likeCount?: number;
  coverWidth?: number;
  coverHeight?: number;
  coverUrl?: string;
  coverKind?: 'generated' | 'image' | 'video';
  coverStyle?: CoverStyle;
  coverText?: string;
  coverUnavailable?: boolean;
  visibility?: PostVisibility;
};

export type OwnedMediaRow = { storage_path: string; mime_type: string; width: number; height: number };
export class EventEditRejected extends Error {}
export type OwnedMediaEdit = { event?: NonNullable<ReturnType<typeof prepareEventDetails>['data']> & { id: string; revision: string; keepMedia: boolean }; postId: string; revision: string; title: string; body: string; media: OwnedMediaRow[]; taxonomy?: PostTaxonomyInput; coverText?: string };

// Two bounded reads per list, not one media request per tile. All existing RLS
// remains in force; unavailable covers never masquerade as generated images.
async function attachAccountPostCovers(posts: AccountPost[]): Promise<AccountPost[]> {
  if (!posts.length) return posts;
  try {
    const ids = posts.map(post => post.id);
    const [styles, media] = await requestOnce(() => Promise.all([
      readCoverPresentation(client(), ids),
      client().from('post_media').select('post_id, storage_path, media_kind, poster_path, sort_order, width, height').in('post_id', ids).order('sort_order'),
    ]));
    if (media.error) throw new Error('Cover unavailable');
    const byMedia = new Map<string, { storage_path: string; media_kind: 'image' | 'video'; poster_path: string | null; width?: number; height?: number }>();
    for (const row of media.data ?? []) if (!byMedia.has(row.post_id)) byMedia.set(row.post_id, row);
    const urls = await postMediaRepository.urls([...byMedia.values()].flatMap(first => { const path = first.media_kind === 'video' ? first.poster_path : first.storage_path; return path ? [path] : []; }));
    const counts = await socialRepository.counts(ids).catch(() => undefined);
    return posts.map(post => {
      const first = byMedia.get(post.id);
      const path = first?.media_kind === 'video' ? first.poster_path : first?.storage_path;
      return { ...post, likeCount: counts?.get(post.id), coverWidth: first?.width, coverHeight: first?.height, coverKind: first?.media_kind ?? 'generated',
        ...styles.get(post.id),
        coverUrl: path ? urls.get(path) : undefined,
        coverUnavailable: Boolean(first && (!path || !urls.has(path))),
      };
    });
  } catch {
    return posts.map(post => ({ ...post, coverUnavailable: true }));
  }
}

const contentTypeLabels: Record<string, string> = {
  experience: '经验',
  question: '问题',
  pitfall: '避坑',
  industry_update: '行业动态',
  resource_recommendation: '资源推荐',
  event: '活动',
};

function client() {
  if (!supabase) throw new Error('Supabase 尚未配置。');
  return supabase;
}

let coverTextServiceEnabled = false;
async function requireCoverTextSupport() {
  if (coverTextServiceEnabled) return;
  const { data, error } = await client().rpc('post_cover_text_enabled');
  if (error?.code === 'PGRST202' || error?.code === '42883') throw new Error('独立封面文案尚待启用。内容已保留，可以先存草稿。');
  if (error || data !== true) throw new Error('暂时无法确认封面文案服务，内容仍保留，未提交。');
  coverTextServiceEnabled = true;
}

async function requireCustomTagSupport(labels: string[]) {
  if (!labels.length) return;
  const { data, error } = await client().rpc('custom_post_tags_enabled');
  if (error?.code === 'PGRST202') throw new Error('自定义标签尚未启用，请先应用开发数据库迁移。内容仍保留，未发布。');
  if (error || data !== true) throw new Error('暂时无法检查标签服务，请稍后重试。内容仍保留，未发布。');
}

export const communityRepository = {
  ensureCoverTextSupport: requireCoverTextSupport,
  async listTopics(): Promise<TopicOption[]> {
    const { data, error } = await client().from('topics').select('code, label_zh').eq('is_active', true).order('sort_order');
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({ code: row.code, label: row.label_zh }));
  },

  async listTags(): Promise<TagOption[]> {
    const { data, error } = await client().from('tags').select('id, slug, label, dimension').eq('is_active', true).neq('dimension', 'custom').order('label');
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  async publishPost(authorId: string, input: PublishPostInput): Promise<string> {
    const visibility = input.visibility ?? 'public';
    if (!['public', 'only_me'].includes(visibility)) throw Error('请选择可见范围。');
    if ((input.managementEnabled || visibility === 'only_me') && !await ownedPostsRepository.enabled()) throw Error('帖子可见范围尚待启用，内容仍保留，可以先存草稿。');
    const images = inputImages(input);
    const firstImage = images[0] ? await readPostImage(images[0]) : undefined;
    const coverText = images.length ? undefined : prepareCoverText(input.coverText);
    if (coverText) await requireCoverTextSupport();
    const coverStyle = images.length ? undefined : input.coverStyle;
    if (coverStyle !== undefined) {
      if (!isCoverStyle(coverStyle)) throw new Error('请选择可用的封面样式。');
      const capability = await client().rpc('post_cover_styles_enabled');
      if (capability.error?.code === 'PGRST202' || capability.error?.code === '42883') throw new Error('自选封面样式保存尚待启用。内容仍保留；可切回“自动”发布。');
      if (capability.error || capability.data !== true) throw new Error('暂时无法检查封面样式服务，内容仍保留，未发布。');
    }
    const selection = prepareTagSelection(input.tagIds, input.customLabels);
    await requireCustomTagSupport(selection.customLabels);
    const db = client();
    const { data: draft, error: draftError } = await db
      .from('posts')
      .insert({
        author_id: authorId,
        content_type: input.contentType,
        primary_topic_code: input.topicCode,
        title: input.title.trim(),
        body: input.body.trim(),
        source_url: input.sourceUrl?.trim() || null,
        source_published_on: input.sourcePublishedOn?.trim() || null,
        relationship_disclosure: input.relationshipDisclosure?.trim() || null,
        status: 'draft',
        ...(coverStyle ? { cover_style: coverStyle } : {}),
        ...(coverText ? { cover_text: coverText } : {}),
      })
      .select(['id', ...(coverStyle ? ['cover_style'] : []), ...(coverText ? ['cover_text'] : [])].join(', '))
      .single<{ id: string; cover_style?: CoverStyle; cover_text?: string }>();

    if (draftError) throw new Error(draftError.message);
    if (coverStyle && draft.cover_style !== coverStyle) throw new Error('封面样式未确认，内容未发布。');
    if (coverText && draft.cover_text !== coverText) throw new Error('封面文案未确认，内容未发布。');

    // Preserve candidate records/media on failure; a lost response does not
    // authorize destructive cleanup of a possibly published contribution.
    if (images.length) {
      const rows = await uploadPostImages(authorId, draft.id, images, input.title, firstImage);
      const { error } = await db.from('post_media').insert(rows);
      if (error) throw Error('图片信息保存未完成，内容未发布。');
    }

    if (selection.customLabels.length) {
      const { error } = await db.rpc('set_owned_post_tags', { p_post_id: draft.id, p_tag_ids: selection.tagIds, p_custom_labels: selection.customLabels });
      if (error?.code === 'PGRST202') throw new Error('自定义标签尚未启用，请先应用开发数据库迁移。内容仍保留，未发布。');
      if (isFiltered(error)) throw Error(filteredContentMessage);
      if (error) throw new Error('标签保存失败，内容未发布。请检查标签后重试。');
    } else if (selection.tagIds.length > 0) {
      const { error: tagError } = await db.from('post_tags').insert(selection.tagIds.map((tagId) => ({ post_id: draft.id, tag_id: tagId })));
      if (tagError) throw new Error(tagError.message);
    }

    const reference: PublicationReference = { postId: draft.id, ...(visibility === 'only_me' ? { visibility } : {}) };
    await confirmPublication(reference, async () => {
      if (input.managementEnabled || visibility === 'only_me') {
        const { error } = await requestOnce(signal => db.rpc('publish_owned_post_managed', { p_post_id: draft.id, p_visibility: visibility }).retry(false).abortSignal(signal));
        if (error) throw new Error(error.message);
        return;
      }
      if (input.mentionsEnabled) {
        const { error } = await db.rpc('publish_owned_post_mentions', { p_post_id: draft.id });
        if (error) throw new Error(error.message);
        return;
      }
      const { error: publishError } = await db
        .from('posts')
        .update({ status: 'published', published_at: new Date().toISOString() })
        .eq('id', draft.id).eq('author_id', authorId).select('id').single();
      if (publishError) throw new Error(publishError.message);
    }, () => communityRepository.isPublicationConfirmed(authorId, reference));
    return draft.id;
  },

  async publishEvent(authorId: string, input: PublishEventInput): Promise<string> {
    const images = inputImages(input);
    const firstImage = images[0] ? await readPostImage(images[0]) : undefined;
    const coverText = images.length ? undefined : prepareCoverText(input.coverText);
    if (coverText) await requireCoverTextSupport();
    const selection = prepareTagSelection(input.tagIds, input.customLabels);
    const prepared = prepareEventDetails(input);
    if (!prepared.data) throw new Error(Object.values(prepared.errors)[0] || '请检查活动信息。');
    const details = prepared.data;
    const coverStyle = images.length ? undefined : input.coverStyle;
    if (coverStyle !== undefined) {
      if (!isCoverStyle(coverStyle)) throw new Error('请选择可用的封面样式。');
      const capability = await client().rpc('post_cover_styles_enabled');
      if (capability.error || capability.data !== true) throw new Error('暂时无法确认封面样式服务，活动未发布。');
    }
    await requireCustomTagSupport(selection.customLabels);
    const db = client();
    const { data: event, error: eventError } = await db
      .from('events')
      .insert({
        title: input.title.trim(),
        summary: input.body.trim(),
        starts_at: details.startsAt,
        timezone: details.timezone,
        format: details.format,
        location_name: details.locationName || null,
        region: details.region || null,
        online_url: details.onlineUrl,
        registration_url: details.registrationUrl,
        source_kind: 'self_managed',
        created_by: authorId,
        status: 'draft',
      })
      .select('id')
      .single();

    if (eventError?.code === '22023') throw Error('请检查活动开始时间，修改后再发布。');
    if (eventError) throw new Error(eventError.message);

    const { data: post, error: postError } = await db
      .from('posts')
      .insert({
        author_id: authorId,
        content_type: 'event',
        primary_topic_code: input.topicCode,
        event_id: event.id,
        title: input.title.trim(),
        body: input.body.trim(),
        status: 'draft',
        ...(coverStyle ? { cover_style: coverStyle } : {}),
        ...(coverText ? { cover_text: coverText } : {}),
      })
      .select(['id', ...(coverStyle ? ['cover_style'] : []), ...(coverText ? ['cover_text'] : [])].join(', '))
      .single<{ id: string; cover_style?: CoverStyle; cover_text?: string }>();

    if (postError) throw new Error(postError.message);
    if (coverStyle && post.cover_style !== coverStyle) throw new Error('活动封面样式未确认，内容未发布。');
    if (coverText && post.cover_text !== coverText) throw new Error('活动封面文案未确认，内容未发布。');

    if (images.length) {
      const rows = await uploadPostImages(authorId, post.id, images, input.title, firstImage);
      const { error } = await db.from('post_media').insert(rows);
      if (error) throw Error('图片信息保存未完成，内容未发布。');
    }

    const { error: relationError } = await db.from('post_events').insert({ post_id: post.id, event_id: event.id, relationship_label: 'organizer' });
    if (relationError) throw new Error(relationError.message);

    if (selection.customLabels.length) {
      const { error } = await db.rpc('set_owned_post_tags', { p_post_id: post.id, p_tag_ids: selection.tagIds, p_custom_labels: selection.customLabels });
      if (error?.code === 'PGRST202') throw new Error('自定义标签尚未启用，请先应用开发数据库迁移。内容仍保留，未发布。');
      if (isFiltered(error)) throw Error(filteredContentMessage);
      if (error) throw new Error('标签保存失败，内容未发布。请检查标签后重试。');
    } else if (selection.tagIds.length > 0) {
      const { error: tagError } = await db.from('post_tags').insert(selection.tagIds.map((tagId) => ({ post_id: post.id, tag_id: tagId })));
      if (tagError) throw new Error(tagError.message);
    }

    // Uploading a poster can outlast the selected start minute.
    if (Date.parse(details.startsAt) < Date.now()) throw Error('开始时间已过，请重新选择。内容仍保留。');
    const publishedAt = new Date().toISOString();
    await confirmPublication({ postId: post.id, eventId: event.id }, async () => {
      if (input.mentionsEnabled) {
        const { error } = await db.rpc('publish_owned_post_mentions', { p_post_id: post.id });
        if (error) throw new Error(error.message);
        return;
      }
      // Legacy environments lack atomic mention publication. Never reveal the post
      // unless the event was accepted, even if the event response was lost.
      const eventResult = await db.from('events').update({ status: 'published' }).eq('id', event.id).eq('created_by', authorId).select('id').single();
      if (eventResult.error) {
        const check = await db.from('events').select('status').eq('id', event.id).eq('created_by', authorId).maybeSingle();
        if (check.error || check.data?.status !== 'published') throw Error('未能确认活动已发布。');
      }
      const postResult = await db.from('posts').update({ status: 'published', published_at: publishedAt }).eq('id', post.id).eq('author_id', authorId).select('id').single();
      if (postResult.error) throw new Error(postResult.error.message);
    }, () => communityRepository.isPublicationConfirmed(authorId, { postId: post.id, eventId: event.id }));
    return post.id;
  },

  async isPublicationConfirmed(authorId: string, reference: PublicationReference): Promise<boolean> {
    if (reference.visibility === 'only_me') {
      const state = await ownedPostsRepository.state(reference.postId);
      return Boolean(state?.manageable && state.section === 'active' && state.visibility === 'only_me');
    }
    const { data: post, error } = await client().from('posts').select('id, status, event_id')
      .eq('id', reference.postId).eq('author_id', authorId).maybeSingle();
    if (error) throw new Error('暂时无法核对发布结果，请稍后再核对。');
    if (!post || post.status !== 'published') return false;
    if (!reference.eventId) return true;
    if (post.event_id !== reference.eventId) return false;
    const { data: event, error: eventError } = await client().from('events').select('id, status')
      .eq('id', reference.eventId).eq('created_by', authorId).maybeSingle();
    if (eventError) throw new Error('暂时无法核对活动结果，请稍后再核对。');
    return event?.status === 'published';
  },

  async mediaEditsEnabled() {
    const { data, error } = await requestOnce(signal => client().rpc('post_media_edits_version').retry(false).abortSignal(signal));
    if (['PGRST202', '42883'].includes(error?.code ?? '')) return false;
    if (error || data !== 'post-media-edits-v1') throw Error('图片编辑服务暂时无法确认。');
    return true;
  },
  async prepareOwnedPostImages(authorId: string, postId: string, images: (PublishImage & { storagePath?: string })[], uploaded: Map<string, OwnedMediaRow>) {
    inputImages({ images });
    const rows: OwnedMediaRow[] = [];
    for (const image of images) {
      if (!image.width || !image.height || !Number.isSafeInteger(image.width) || !Number.isSafeInteger(image.height)) throw Error('图片尺寸尚未读取，请重新加载后再编辑。');
      let row = image.storagePath ? { storage_path: image.storagePath, mime_type: image.mimeType ?? '', width: image.width, height: image.height } : uploaded.get(image.uri);
      if (!row) {
        const [next] = await uploadPostImages(authorId, postId, [image], '');
        row = { storage_path: next.storage_path, mime_type: next.mime_type, width: image.width, height: image.height };
        uploaded.set(image.uri, row);
      }
      rows.push(row);
    }
    return rows;
  },
  async saveOwnedPostMedia(intent: OwnedMediaEdit) {
    const prepared = preparePostEdit(intent.title, intent.body, intent.taxonomy);
    const { error } = await requestOnce(signal => client().rpc(intent.event ? 'edit_owned_event' : 'edit_owned_post_media', {
      ...(intent.event ? { p_event: intent.event } : {}),
      p_post_id: intent.postId, p_revision: intent.revision, p_title: prepared.title, p_body: prepared.body, p_media: intent.event?.keepMedia ? null : intent.media,
      p_topic_code: prepared.taxonomy?.topicCode ?? null, p_tag_ids: prepared.taxonomy?.tagIds ?? null, p_custom_labels: prepared.taxonomy?.customLabels ?? null,
      p_set_cover_text: intent.coverText !== undefined, p_cover_text: prepareCoverText(intent.coverText) ?? null,
    }).retry(false).abortSignal(signal));
    if (isFiltered(error)) throw Error(filteredContentMessage);
    if (intent.event && error?.code === 'PGRST202') throw new EventEditRejected('活动编辑服务尚未启用，修改仍保留。');
    if (intent.event && error?.code === '22023') throw new EventEditRejected('请检查活动时间、地点和链接，修改仍保留。');
    if (intent.event && ['40001', '42501'].includes(error?.code ?? '')) throw new EventEditRejected('活动已更新或无法编辑，请保留文字并重新打开。');
    if (error) throw Error('保存结果尚未确认，修改已保留，请先核对。');
  },
  async checkOwnedPostMedia(authorId: string, intent: OwnedMediaEdit) {
    const db = client();
    const [post, media, taxonomy, event] = await requestOnce(() => Promise.all([
      db.from('posts').select('title, body, cover_text, updated_at').eq('id', intent.postId).eq('author_id', authorId).maybeSingle(),
      db.from('post_media').select('storage_path, mime_type, width, height').eq('post_id', intent.postId).order('sort_order'),
      intent.taxonomy ? communityRepository.getOwnedPostTaxonomy(authorId, intent.postId) : Promise.resolve(null),
      intent.event ? db.from('events').select('title,summary,starts_at,timezone,format,location_name,region,online_url,registration_url').eq('id', intent.event.id).eq('created_by', authorId).single() : null,
    ]));
    if (event?.error) throw Error('暂时无法核对活动安排，修改仍保留。');
    if (post.error || media.error || !post.data || !Array.isArray(media.data)) throw Error('暂时无法核对保存结果，修改仍保留。');
    const target = preparePostEdit(intent.title, intent.body, intent.taxonomy), tags = intent.taxonomy;
    const tagsMatch = !tags || Boolean(taxonomy && taxonomy.topicCode === tags.topicCode &&
      tags.tagIds.every(id => taxonomy.tags.some(tag => tag.id === id)) &&
      (tags.customLabels ?? []).every(label => taxonomy.tags.some(tag => tag.label.toLocaleLowerCase() === label.toLocaleLowerCase())) &&
      taxonomy.tags.every(tag => tags.tagIds.includes(tag.id) || (tags.customLabels ?? []).some(label => label.toLocaleLowerCase() === tag.label.toLocaleLowerCase())));
    const sameMedia = media.data.length === intent.media.length && media.data.every((row, i) => row.storage_path === intent.media[i].storage_path && row.mime_type === intent.media[i].mime_type && row.width === intent.media[i].width && row.height === intent.media[i].height);
    const e = event?.data, expected = intent.event;
    const eventMatches = !expected || (e && e.title === target.title && e.summary === target.body && Date.parse(e.starts_at) === Date.parse(expected.startsAt) &&
      e.timezone === expected.timezone && e.format === expected.format && (e.location_name ?? '') === expected.locationName && (e.region ?? '') === expected.region && e.online_url === expected.onlineUrl && e.registration_url === expected.registrationUrl);
    if (eventMatches && post.data.title === target.title && post.data.body === target.body && (expected?.keepMedia || sameMedia) && tagsMatch && (intent.coverText === undefined || (post.data.cover_text ?? '') === (prepareCoverText(intent.coverText) ?? ''))) return true;
    if (post.data.updated_at !== intent.revision) throw Error('服务器上的帖子已变化，未覆盖其他修改。请保留文字并重新打开编辑。');
    return false;
  },

  async getOwnedPostTaxonomy(authorId: string, postId: string): Promise<OwnedPostTaxonomy> {
    const { data, error } = await client().from('posts')
      .select('primary_topic_code, topics!posts_primary_topic_code_fkey(label_zh), post_tags(tag_id, tags(id, slug, label, dimension))')
      .eq('id', postId).eq('author_id', authorId).single();
    if (error) throw new Error(error.message);
    const row = data as unknown as { primary_topic_code: string; topics: { label_zh: string } | null; post_tags: { tag_id: string; tags: TagOption | null }[] };
    // Inactive taxonomy rows are hidden by RLS; preserve their existing associations by ID.
    const tags = row.post_tags.map((item) => item.tags ?? { id: item.tag_id, slug: item.tag_id, label: '保留标签', labelUnavailable: true });
    return { topicCode: row.primary_topic_code, topicLabel: row.topics?.label_zh ?? row.primary_topic_code, tagIds: tags.map((tag) => tag.id), tags };
  },

  async updateOwnedPost(authorId: string, postId: string, title: string, body: string, taxonomy?: PostTaxonomyInput, coverText?: string, mentionsEnabled = false, managementEnabled = false): Promise<void> {
    const prepared = preparePostEdit(title, body, taxonomy);
    if (mentionsEnabled || managementEnabled) {
      const nextCoverText = coverText === undefined ? null : prepareCoverText(coverText) ?? null;
      const request = client().rpc(managementEnabled ? 'edit_owned_post_managed' : 'edit_owned_post_mentions', {
        p_post_id: postId, p_title: prepared.title, p_body: prepared.body,
        p_topic_code: prepared.taxonomy?.topicCode ?? null, p_tag_ids: prepared.taxonomy?.tagIds ?? null,
        p_custom_labels: prepared.taxonomy?.customLabels ?? null, p_set_cover_text: coverText !== undefined, p_cover_text: nextCoverText,
      });
      const { error } = await (managementEnabled ? requestOnce(signal => request.retry(false).abortSignal(signal)) : request);
      if (isFiltered(error)) throw Error(filteredContentMessage);
      if (error) throw new Error('保存结果尚未确认，修改仍保留。请重试保存相同内容。');
      return;
    }
    if (coverText !== undefined) {
      const nextCoverText = prepareCoverText(coverText) ?? null;
      await requireCoverTextSupport();
      const { error } = await client().rpc('edit_owned_post_cover_text', {
        p_post_id: postId, p_title: prepared.title, p_body: prepared.body, p_cover_text: nextCoverText,
        p_topic_code: prepared.taxonomy?.topicCode ?? null, p_tag_ids: prepared.taxonomy?.tagIds ?? null,
        p_custom_labels: prepared.taxonomy?.customLabels ?? null,
      });
      if (isFiltered(error)) throw Error(filteredContentMessage);
      if (error) throw new Error('保存结果尚未确认，修改仍保留。请重试保存相同内容。');
      return;
    }
    if (prepared.taxonomy) {
      const withCustomTags = Boolean(prepared.taxonomy.customLabels?.length);
      const { error } = await client().rpc(withCustomTags ? 'edit_owned_post_with_tags' : 'edit_owned_post', {
        p_post_id: postId, p_title: prepared.title, p_body: prepared.body,
        p_topic_code: prepared.taxonomy.topicCode, p_tag_ids: prepared.taxonomy.tagIds,
        ...(withCustomTags ? { p_custom_labels: prepared.taxonomy.customLabels } : {}),
      });
      if (error?.code === 'PGRST202') throw new Error('话题和标签更新尚未启用，请先应用开发数据库迁移。你的修改仍保留在此页。');
      if (error) throw new Error('保存失败，请确认话题和标签仍可用后重试。');
      return;
    }
    const { data, error } = await client()
      .from('posts')
      .update({ title: prepared.title, body: prepared.body })
      .eq('id', postId)
      .eq('author_id', authorId)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error('没有找到可编辑的本人内容。');
  },

  async listComments(postId: string): Promise<PostComment[]> {
    const threaded = await client().rpc('read_post_comments', { p_post_id: postId });
    if (!threaded.error) {
      if (!Array.isArray(threaded.data)) throw new Error('评论加载失败，请重试。');
      return threaded.data.map((row: { deleted?: boolean; id: string; author_id: string | null; body: string; display_name: string | null; created_at: string; parent_id: string | null; reply_to_id: string | null }) => ({
        id: row.id, deleted: row.deleted, authorId: row.author_id ?? undefined, body: row.body, author: row.deleted ? '原评论' : row.author_id === null ? '已注销用户' : displayNameOrDefault(row.display_name),
        createdAt: new Date(row.created_at).toLocaleDateString('zh-CN'), parentId: row.parent_id ?? undefined, replyToId: row.reply_to_id ?? undefined,
      }));
    }
    if (!['PGRST202', '42883'].includes(threaded.error.code)) throw new Error('评论加载失败，请重试。');
    // Legacy root comments still work until the separately approved activation.
    const { data, error } = await client()
      .from('comments')
      .select('id, author_id, body, created_at, profiles!comments_author_id_fkey(display_name)')
      .eq('post_id', postId)
      .eq('status', 'published')
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      authorId: row.author_id,
      body: row.body,
      author: displayNameOrDefault((row.profiles as unknown as { display_name: string } | null)?.display_name),
      createdAt: new Date(row.created_at).toLocaleDateString('zh-CN'),
    }));
  },

  async addComment(authorId: string, postId: string, body: string): Promise<PostComment> {
    const prepared = prepareComment(body);
    const { data, error } = await client().from('comments')
      .insert({ author_id: authorId, post_id: postId, body: prepared, status: 'published' })
      .select('id, author_id, body, created_at, profiles!comments_author_id_fkey(display_name)')
      .single();
    if (isFiltered(error)) throw Error(filteredContentMessage);
    if (error || !data) throw new Error('未能确认发送结果，文字已保留。请先重新加载评论，确认后再决定是否重发。');
    return {
      id: data.id,
      authorId: data.author_id,
      body: data.body,
      author: displayNameOrDefault((data.profiles as unknown as { display_name: string } | null)?.display_name),
      createdAt: new Date(data.created_at).toLocaleDateString('zh-CN'),
    };
  },

  async isPostSaved(profileId: string, postId: string): Promise<boolean> {
    const { data, error } = await client().from('saved_items').select('id').eq('profile_id', profileId).eq('post_id', postId).maybeSingle();
    if (error) throw new Error(error.message);
    return Boolean(data);
  },

  async setPostSaved(profileId: string, postId: string, saved: boolean): Promise<boolean> {
    const db = client();
    return persistSavedState(saved, () => saved
      ? db.from('saved_items').insert({ profile_id: profileId, post_id: postId }).select('id')
      : db.from('saved_items').delete().eq('profile_id', profileId).eq('post_id', postId).select('id'),
    () => communityRepository.isPostSaved(profileId, postId));
  },

  async getProfile(profileId: string): Promise<AccountProfile> {
    const { data, error } = await client()
      .from('profiles')
      .select('display_name, role_title, region, industry, bio, expertise_summary, avatar_path')
      .eq('id', profileId)
      .single();
    if (error) throw new Error(error.message);
    const company = await companyRepository.get(profileId);
    return {
      displayName: data.display_name,
      roleTitle: data.role_title ?? '',
      region: data.region ?? '',
      industry: data.industry ?? '',
      bio: data.bio ?? '',
      avatarPath: data.avatar_path ?? '',
      expertiseSummary: data.expertise_summary ?? '',
      companyName: company.name,
      companyPublic: company.is_public,
      companyEnabled: company.enabled,
    };
  },

  async updateProfile(profileId: string, profile: AccountProfile): Promise<AccountProfile> {
    const draft = prepareProfileEdit(profile);
    requireOwnedAvatarPath(profileId, draft.avatarPath);
    if (draft.companyEnabled) {
      const row = await companyRepository.save(draft);
      const confirmed = confirmProfileUpdate(profileId, row);
      profileAvatarCache.invalidate(profileId);
      return confirmed;
    }
    const { data, error } = await client().from('profiles').update({
      display_name: draft.displayName,
      role_title: draft.roleTitle || null,
      region: draft.region || null,
      industry: draft.industry || null,
      bio: draft.bio || null,
      avatar_path: draft.avatarPath || null,
      expertise_summary: draft.expertiseSummary || null,
    }).eq('id', profileId).select('id, display_name, role_title, region, industry, bio, expertise_summary, avatar_path').maybeSingle();
    if (error) throw new Error(error.message);
    const confirmed = confirmProfileUpdate(profileId, data);
    profileAvatarCache.invalidate(profileId);
    return confirmed;
  },

  async getAccountSummary(profileId: string): Promise<AccountSummary> {
    const db = client();
    if (await ownedPostsRepository.enabled()) {
      const [counts, saves] = await Promise.all([db.rpc('owned_posts_counts'), db.from('saved_items').select('id', { count: 'exact', head: true }).eq('profile_id', profileId)]);
      if (counts.error || saves.error || !Number.isSafeInteger(counts.data?.active) || counts.data.active < 0) throw Error('内容统计加载失败，请重试。');
      return { posts: counts.data.active, saves: saves.count ?? 0 };
    }
    const [posts, saves] = await Promise.all([
      db.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', profileId),
      db.from('saved_items').select('id', { count: 'exact', head: true }).eq('profile_id', profileId),
    ]);
    const firstError = posts.error ?? saves.error;
    if (firstError) throw new Error(firstError.message);
    return { posts: posts.count ?? 0, saves: saves.count ?? 0 };
  },

  async listMyPosts(profileId: string): Promise<AccountPost[]> {
    if (await ownedPostsRepository.enabled()) {
      const entries = await ownedPostsRepository.page('active');
      return communityRepository.readAccountPostCovers(entries.map(row => ({ id: row.postId, title: row.title, authorId: profileId, bodyPreview: parseBodyReferences(row.body).text.replace(/\s+/g, ' ').trim().slice(0, 80), meta: row.visibility === 'only_me' ? '仅自己可见' : '已发布', visibility: row.visibility })));
    }
    const { data, error } = await client()
      .from('posts')
      .select('id, title, body, status, published_at, created_at')
      .eq('author_id', profileId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    return attachAccountPostCovers((data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      authorId: profileId,
      bodyPreview: parseBodyReferences(row.body ?? '').text.replace(/\s+/g, ' ').trim().slice(0, 80),
      meta: row.status === 'published'
        ? `已发布 · ${new Date(row.published_at ?? row.created_at).toLocaleDateString('zh-CN')}`
        : '草稿',
    })));
  },

  readAccountPostCovers: attachAccountPostCovers,

  async listMySavedPosts(profileId: string): Promise<AccountPost[]> {
    const { data, error } = await client()
      .from('saved_items')
      .select('created_at, posts!saved_items_post_id_fkey(id, title, body, content_type, published_at, author_id, profiles!posts_author_id_fkey(display_name, account_number))')
      .eq('profile_id', profileId)
      .not('post_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    return attachAccountPostCovers((data ?? []).flatMap((row) => {
      const post = row.posts as unknown as { id: string; title: string; body: string; content_type: string; published_at: string | null; author_id: string; profiles: { display_name: string; account_number: string } | null } | null;
      return post ? [{
        id: post.id,
        title: post.title,
        authorId: post.author_id, author: displayNameOrDefault(post.profiles?.display_name, post.profiles?.account_number),
        bodyPreview: parseBodyReferences(post.body ?? '').text.replace(/\s+/g, ' ').trim().slice(0, 80),
        meta: `${contentTypeLabels[post.content_type] ?? post.content_type} · 收藏于 ${new Date(row.created_at).toLocaleDateString('zh-CN')}`,
      }] : [];
    }));
  },
};
