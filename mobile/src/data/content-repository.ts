import { people as fixturePeople, posts as fixturePosts, resources as fixtureResources, type CommunityEvent, type PublicPerson, type PostPreview, type ResourcePreview } from './fixtures';
import { hasSupabaseConfig, supabase } from './supabase';
import { publishedEventPostId } from '@/utils/event-discovery';
import { eventFormatLabels, eventTime } from '@/utils/event-time';
import { sameRegion } from '@/utils/post-presentation';
import { socialRepository } from './social-repository';
import { readCoverPresentation } from '@/utils/read-cover-presentation';
import { displayNameOrDefault } from '@/utils/display-name';
import { normalizeTag, tagKey } from '@/utils/topic-tags';
import { parseBodyReferences, serializeBodyReferences } from '@/utils/body-references';
import { recommendationRepository } from './recommendation-repository';
import { orderRecommendedPosts } from '@/utils/recommendation-preferences';
import { fixturePostSearch, validatePostSearch, type PostSearchOptions } from '@/utils/search-options';
import { postMediaRepository } from './post-media-repository';

export type FeedView = 'recommended' | 'local' | 'following';
export type FeedOptions = { view: FeedView; region?: string; latest?: boolean; accountId?: string };

export type SearchResultKind = 'post' | 'organization' | 'profile' | 'tool' | 'event';

export type SearchResult = {
  id: string;
  eventPostId?: string;
  kind: SearchResultKind;
  title: string;
  summary: string;
  meta: string;
  post?: PostPreview;
};

export type ContentRepository = {
  mode: 'fixtures' | 'supabase';
  listSharePosts: (ownerId: string, tab: 'likes' | 'saved' | 'mine') => Promise<PostPreview[]>;
  listHomePosts: (options?: FeedOptions) => Promise<PostPreview[]>;
  listTopicPosts: (label: string) => Promise<PostPreview[]>;
  getPost: (id: string, withMedia?: boolean) => Promise<PostPreview | null>;
  getResource: (id: string) => Promise<ResourcePreview | null>;
  search: (query: string, kinds?: SearchResultKind[], options?: PostSearchOptions) => Promise<SearchResult[]>;
  searchFiltersEnabled: () => Promise<boolean>;
  getCommunity: () => Promise<{ people: PublicPerson[]; events: CommunityEvent[] }>;
  getPerson: (id: string) => Promise<{ person: PublicPerson; posts: PostPreview[] } | null>;
};

const contentTypeLabels: Record<string, string> = {
  experience: '经验',
  question: '问题',
  pitfall: '避坑',
  industry_update: '行业动态',
  resource_recommendation: '资源推荐',
  event: '活动',
};

const resourceKindLabels: Record<SearchResultKind, string> = {
  post: '帖子',
  organization: '服务商 / 公司',
  profile: '专业人士',
  tool: '工具',
  event: '活动',
};

type PostRow = {
  id: string;
  author_id: string;
  status: string;
  content_type: string;
  title: string;
  body: string;
  published_at: string | null;
  updated_at: string;
  profiles: { display_name: string; region: string | null } | null;
  topics: { label_zh: string } | null;
  post_tags?: { tags: { label: string } | null }[];
  events?: EventRow | null;
};

type PersonRow = {
  id: string;
  display_name: string;
  role_title: string | null;
  region: string | null;
  industry: string | null;
  bio: string | null;
  expertise_summary: string | null;
};

type EventRow = {
  cancelled_at?: string | null;
  updated_at?: string;
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  timezone: string;
  format: CommunityEvent['format'];
  location_name: string | null;
  region: string | null;
  online_url: string | null;
  registration_url: string | null;
  posts?: { id: string; status: string; published_at: string | null }[];
};

function mapPerson(row: PersonRow): PublicPerson {
  return { id: row.id, name: displayNameOrDefault(row.display_name), role: row.role_title ?? '', region: row.region ?? '', industry: row.industry ?? '', bio: row.bio ?? '', expertise: row.expertise_summary ?? '' };
}

function mapEvent(row: EventRow, postId?: string): CommunityEvent {
  return { id: row.id, postId, cancelled: row.cancelled_at === undefined ? undefined : Boolean(row.cancelled_at), updatedAt: row.updated_at, title: row.title, startsAt: row.starts_at, endsAt: row.ends_at ?? undefined, timezone: row.timezone, format: row.format, location: row.location_name ?? '', region: row.region ?? '', onlineUrl: row.online_url ?? undefined, registrationUrl: row.registration_url ?? undefined };
}

type PostMediaRow = {
  post_id: string;
  storage_path: string;
  media_kind: 'image' | 'video';
  mime_type?: string;
  poster_path: string | null;
  duration_ms: number | null;
  sort_order: number;
  width: number | null;
  height: number | null;
};

type ResourceRow = {
  kind: SearchResultKind;
  source_id: string;
  title: string;
  summary: string | null;
  location: string | null;
  category_codes: string[] | null;
  region_codes: string[] | null;
};

type SearchRow = {
  kind: SearchResultKind;
  post_id: string | null;
  organization_id: string | null;
  profile_id: string | null;
  tool_id: string | null;
  event_id: string | null;
  title: string;
  summary: string | null;
  facet_codes: string[] | null;
};

function compactText(value: string, maxLength = 180) {
  const parsed = parseBodyReferences(value);
  if (parsed.references.length) {
    const compact = parsed.text.length > maxLength ? `${parsed.text.slice(0, maxLength)}…` : parsed.text;
    return serializeBodyReferences(compact, parsed.references);
  }
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength).trim()}…` : normalized;
}

function mapPost(row: PostRow): PostPreview {
  return {
    id: row.id,
    authorId: row.author_id,
    authorRegion: row.profiles?.region ?? undefined,
    publishedAt: row.published_at ?? undefined,
    updatedAt: row.updated_at,
    status: row.status,
    type: contentTypeLabels[row.content_type] ?? row.content_type,
    topic: row.topics?.label_zh ?? '未分类',
    tags: row.post_tags?.map((item) => item.tags?.label).filter((label): label is string => Boolean(label)),
    title: row.title,
    excerpt: compactText(row.body),
    body: row.body,
    author: displayNameOrDefault(row.profiles?.display_name),
    meta: row.published_at ? new Date(row.published_at).toLocaleDateString('zh-CN') : '最近更新',
    event: row.events ? mapEvent(row.events, row.id) : undefined,
  };
}

async function attachPostCovers(posts: PostPreview[], detail = false) {
  if (!supabase || posts.length === 0) return posts;
  const db = supabase;
  // Separate optional-column read keeps older environments readable until activation.
  const ids = posts.map(post => post.id);
  const [styleRows, mediaRows] = await Promise.all([
    readCoverPresentation(db, ids),
    db.from('post_media')
      .select('post_id, storage_path, media_kind, poster_path, duration_ms, sort_order, width, height, mime_type')
      .in('post_id', ids).order('sort_order', { ascending: true }),
  ]);
  posts = posts.map(post => ({ ...post, ...styleRows.get(post.id) }));
  const { data, error } = mediaRows;

  if (error) {
    // Keep the feed readable while an older backend is waiting for the media migration.
    if (error.code === '42P01' || error.code === 'PGRST205') return posts;
    throw new Error(error.message);
  }

  const grouped = new Map<string, PostMediaRow[]>();
  for (const media of (data ?? []) as PostMediaRow[]) {
    const bucket = grouped.get(media.post_id);
    if (bucket) bucket.push(media);
    else grouped.set(media.post_id, [media]);
  }

  const urls = await postMediaRepository.urls([...grouped.values()].flatMap(rows => { return (detail ? rows.slice(0, 18) : rows.slice(0, 1)).flatMap(item => { const path = item.media_kind === 'video' ? item.poster_path : item.storage_path; return path ? [path] : []; }); })).catch(() => new Map<string, string>());
  return posts.map((post) => {
    const media = grouped.get(post.id) ?? [];
    const first = media[0];
    if (!first) return { ...post, coverKind: 'generated' as const };
    const previewPath = first.media_kind === 'video' ? first.poster_path : first.storage_path;
    const durationSeconds = first.duration_ms ? Math.round(first.duration_ms / 1000) : 0;
    return {
      ...post,
      coverKind: first.media_kind,
      coverWidth: first.width ?? undefined,
      coverHeight: first.height ?? undefined,
      coverUrl: previewPath ? urls.get(previewPath) : undefined,
      mediaCount: media.length,
      ...(detail ? { mediaImages: media.filter(item => item.media_kind === 'image').slice(0, 18).map(item => ({ path: item.storage_path, url: urls.get(item.storage_path), width: item.width ?? undefined, height: item.height ?? undefined, mimeType: item.mime_type })) } : {}),
      durationLabel: durationSeconds ? `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}` : undefined,
    };
  });
}

async function attachPostPresentation(posts: PostPreview[], detail = false) {
  const [covered, counts] = await Promise.all([attachPostCovers(posts, detail), socialRepository.counts(posts.map((post) => post.id))]);
  return covered.map((post) => ({ ...post, likeCount: counts?.get(post.id) }));
}

function mapResource(row: ResourceRow): ResourcePreview {
  return {
    id: row.source_id,
    kind: resourceKindLabels[row.kind],
    name: row.title,
    summary: row.summary ?? '资料正在补充中。',
    location: row.location ?? '地区未注明',
    tags: [...(row.category_codes ?? []), ...(row.region_codes ?? [])].slice(0, 4),
  };
}

function sourceId(row: SearchRow) {
  return row.post_id ?? row.organization_id ?? row.profile_id ?? row.tool_id ?? row.event_id ?? '';
}

const fixtureRepository: ContentRepository = {
  mode: 'fixtures',
  async listSharePosts() { return []; },
  async searchFiltersEnabled() { return true; },
  async listTopicPosts(label) { const key = tagKey(normalizeTag(label)); return fixturePosts.filter(post => post.tags?.some(tag => tagKey(tag) === key)); },
  async getCommunity() {
    return { people: fixturePeople, events: [] };
  },
  async getPerson(id) {
    const person = fixturePeople.find((item) => item.id === id);
    return person ? { person, posts: fixturePosts.filter((post) => post.authorId === id) } : null;
  },
  async listHomePosts(options) {
    if (options?.view === 'following') return [];
    const posts = fixturePosts.map((post) => ({ ...post, authorRegion: fixturePeople.find((person) => person.id === post.authorId)?.region }));
    return options?.view === 'local' ? posts.filter((post) => sameRegion(post.authorRegion, options.region)) : posts;
  },
  async getPost(id) {
    return fixturePosts.find((post) => post.id === id) ?? null;
  },
  async getResource(id) {
    return fixtureResources.find((resource) => resource.id === id) ?? null;
  },
  async search(query, kinds, options) {
    const normalized = query.trim().toLocaleLowerCase();
    const include = (kind: SearchResultKind) => !kinds || kinds.includes(kind);
    const postResults: SearchResult[] = include('post')
      ? fixturePosts.map((post) => ({ id: post.id, kind: 'post', title: post.title, summary: post.excerpt, meta: `${post.type} · ${post.topic}`, post }))
      : [];
    const personResults: SearchResult[] = include('profile')
      ? fixturePeople.map((person) => ({ id: person.id, kind: 'profile', title: person.name, summary: person.bio || person.expertise || '还没有填写介绍。', meta: [person.role, person.region].filter(Boolean).join(' · ') || '社区成员' }))
      : [];
    const resourceResults: SearchResult[] = fixtureResources
      .filter((resource) => resource.kind !== '专业人士')
      .map<SearchResult>((resource) => ({
        id: resource.id,
        kind: resource.kind === '专业人士' ? 'profile' : resource.kind === '工具' ? 'tool' : 'organization',
        title: resource.name,
        summary: resource.summary,
        meta: `${resource.kind} · ${resource.location}`,
      }))
      .filter((result) => include(result.kind));

    const matches = [...postResults, ...personResults, ...resourceResults].filter((result) =>
      normalized ? `${result.title} ${result.summary} ${result.meta}`.toLocaleLowerCase().includes(normalized) : true,
    );
    return options ? fixturePostSearch(matches, options).slice(0, 30) : matches;
  },
};

const postSelection = 'id, author_id, status, content_type, title, body, published_at, updated_at, profiles!posts_author_id_fkey(display_name, region), topics!posts_primary_topic_code_fkey(label_zh), post_tags(tags(label))';
const personSelection = 'id, display_name, role_title, region, industry, bio, expertise_summary';
// Read-only compatibility with environments awaiting the build 12 migration.
async function withEventState<T extends { error: { code: string } | null }>(read: (fields: string) => PromiseLike<T>) {
  const result = await read(eventSelection + ', cancelled_at');
  return result.error?.code === '42703' ? await read(eventSelection) : result;
}
const eventSelection = 'id, updated_at, title, starts_at, ends_at, timezone, format, location_name, region, online_url, registration_url';
const eventPostSelection = 'posts!posts_event_id_fkey(id, status, published_at)';
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

const supabaseRepository: ContentRepository = {
  mode: 'supabase',
  async listSharePosts(ownerId, tab) {
    const db = supabase!;
    let ids: string[] | null = null;
    if (tab !== 'mine') {
      const result = await db.from(tab === 'likes' ? 'post_likes' : 'saved_items').select('post_id').eq('profile_id', ownerId).not('post_id', 'is', null).order('created_at', { ascending: false }).limit(30);
      if (result.error) throw Error('帖子列表加载失败，请重试。');
      ids = (result.data ?? []).map(row => row.post_id);
      if (!ids.length) return [];
    }
    let query = db.from('posts').select(postSelection.replace('profiles!posts_author_id_fkey(', 'profiles!posts_author_id_fkey!inner('))
      .eq('status', 'published').lte('published_at', new Date().toISOString()).eq('profiles.is_public', true).eq('profiles.status', 'active')
      .order('published_at', { ascending: false }).limit(30);
    query = ids ? query.in('id', ids) : query.eq('author_id', ownerId);
    const { data, error } = await query;
    if (error) throw Error('帖子列表加载失败，请重试。');
    return attachPostPresentation(((data ?? []) as unknown as PostRow[]).map(mapPost));
  },
  async listTopicPosts(input) {
    const label = normalizeTag(input).replace(/[\\%_]/g, '\\$&');
    // Filter actual tag associations before limiting; title/body keyword
    // matches and a truncated general feed are not a topic collection.
    const matched = await supabase!.from('posts').select('id, post_tags!inner(tags!inner(label))')
      .eq('status', 'published').ilike('post_tags.tags.label', label)
      .order('published_at', { ascending: false }).limit(30);
    if (matched.error) throw Error('话题内容读取失败，请重试。');
    const ids = (matched.data ?? []).map(row => row.id);
    if (!ids.length) return [];
    const { data, error } = await supabase!.from('posts').select(postSelection).eq('status', 'published')
      .in('id', ids).order('published_at', { ascending: false });
    if (error) throw Error('话题内容读取失败，请重试。');
    return attachPostPresentation(((data ?? []) as unknown as PostRow[]).map(mapPost));
  },
  async getCommunity() {
    const [peopleResult, eventsResult] = await Promise.all([
      supabase!.from('profiles').select(personSelection).eq('is_public', true).eq('status', 'active').order('created_at', { ascending: false }).limit(12),
      withEventState(fields => supabase!.from('events').select(`${fields}, ${eventPostSelection}`).eq('status', 'published').gte('starts_at', new Date().toISOString()).order('starts_at', { ascending: true }).limit(8)),
    ]);
    if (peopleResult.error) throw new Error(peopleResult.error.message);
    if (eventsResult.error) throw new Error(eventsResult.error.message);
    return {
      people: ((peopleResult.data ?? []) as unknown as PersonRow[]).map(mapPerson),
      events: ((eventsResult.data ?? []) as unknown as EventRow[]).map((event) => mapEvent(event, publishedEventPostId(event.posts))),
    };
  },
  async getPerson(id) {
    if (!isUuid(id)) return null;
    const { data: person, error: personError } = await supabase!.from('profiles').select(personSelection).eq('id', id).eq('is_public', true).eq('status', 'active').maybeSingle();
    if (personError) throw new Error(personError.message);
    if (!person) return null;
    const { data: posts, error: postsError } = await supabase!.from('posts').select(postSelection).eq('author_id', id).eq('status', 'published').order('published_at', { ascending: false }).limit(30);
    if (postsError) throw new Error(postsError.message);
    return { person: mapPerson(person as PersonRow), posts: await attachPostCovers(((posts ?? []) as unknown as PostRow[]).map(mapPost)) };
  },
  async listHomePosts(options = { view: 'recommended' }) {
    if (options.view === 'local' && !options.region?.trim()) return [];
    if (options.view === 'following' && !options.accountId) return [];
    if (options.view === 'recommended' && !options.latest) {
      const rankedIds = await recommendationRepository.postIds(options.accountId);
      if (rankedIds !== null) {
        if (!rankedIds.length) return [];
        const { data, error } = await supabase!.from('posts').select(postSelection).eq('status', 'published').in('id', rankedIds);
        if (error) throw Error('推荐内容读取失败，请重试。');
        const visible = orderRecommendedPosts((data ?? []) as unknown as PostRow[], rankedIds);
        return attachPostCovers(visible.map(mapPost));
      }
    }
    const ids = await supabase!.rpc('community_feed_post_ids', { p_view: options.view, p_region: options.region ?? '', p_limit: 30 });
    const notActivated = ids.error?.code === 'PGRST202';
    if (ids.error && !notActivated) throw new Error('信息流加载失败，请重试。');
    if (notActivated && options.view === 'following') throw new Error('关注信息流尚未启用，请稍后再试。');
    let query = supabase!.from('posts').select(postSelection).eq('status', 'published').order('published_at', { ascending: false }).limit(30);
    if (!notActivated) {
      const postIds = (ids.data as { post_id: string }[] ?? []).map((row) => row.post_id);
      if (!postIds.length) return [];
      query = query.in('id', postIds);
    } else if (options.view === 'local') {
      // Old backend: restrict authors before limiting posts, never filter only a truncated general feed.
      const authors = await supabase!.from('profiles').select('id, region').eq('is_public', true).eq('status', 'active');
      if (authors.error) throw new Error('城市内容加载失败，请重试。');
      const authorIds = (authors.data ?? []).filter((person) => sameRegion(person.region, options.region)).map((person) => person.id);
      if (!authorIds.length) return [];
      query = query.in('author_id', authorIds);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return attachPostCovers(((data ?? []) as unknown as PostRow[]).map(mapPost));
  },
  async getPost(id, withMedia = true) {
    const { data, error } = await withEventState(fields => supabase!.from('posts').select(`${postSelection}, events!posts_event_id_fkey(${fields})`).eq('id', id).maybeSingle());
    if (error) throw new Error(error.message);
    if (!data) return null;
    const [post] = await attachPostCovers([mapPost(data as unknown as PostRow)], withMedia);
    return post;
  },
  async getResource(id) {
    const { data, error } = await supabase!.from('resource_directory').select('kind, source_id, title, summary, location, category_codes, region_codes').eq('source_id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapResource(data as unknown as ResourceRow) : null;
  },
  async searchFiltersEnabled() {
    const { data, error } = await supabase!.rpc('post_search_version');
    if (error?.code === 'PGRST202') return false;
    if (error || data !== 'post-search-v1') throw Error('搜索筛选暂不可用，请重试。');
    return true;
  },
  async search(query, kinds, options) {
    if (options) {
      validatePostSearch(options);
      if (kinds?.length !== 1 || kinds[0] !== 'post') throw Error('筛选仅用于帖子搜索。');
    }
    const { data, error } = options ? await supabase!.rpc('search_public_posts_v1', {
      p_query: query, p_sort: options.sort, p_days: options.days, p_media: options.media, p_limit: 30,
    }) : await supabase!.rpc('search_public_documents', {
      search_query: query,
      requested_kinds: kinds ?? null,
      result_limit: 30,
    });
    if (error) throw new Error(options ? '帖子筛选加载失败，请重试。' : error.message);
    if (options && (!Array.isArray(data) || data.length > 30 || data.some(row => !row || row.kind !== 'post' || typeof row.post_id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.post_id) || typeof row.title !== 'string') || new Set(data.map(row => row.post_id)).size !== data.length)) throw Error('搜索结果无效，请重试。');
    const rows = (data ?? []) as unknown as SearchRow[];
    const postIds = rows.filter((row) => row.kind === 'post' && row.post_id).map((row) => row.post_id!);
    const postPreviews = new Map<string, PostPreview>();
    if (postIds.length) {
      const { data: posts, error: postError } = await supabase!.from('posts').select(postSelection).eq('status', 'published').in('id', postIds);
      if (postError) throw new Error('帖子预览加载失败，请重试。');
      for (const post of await attachPostCovers(((posts ?? []) as unknown as PostRow[]).map(mapPost))) postPreviews.set(post.id, post);
    }
    const eventIds = [...new Set(rows.filter((row) => row.kind === 'event' && row.event_id).map((row) => row.event_id!))];
    const events = new Map<string, CommunityEvent>();
    if (eventIds.length) {
      const { data: eventRows, error: eventError } = await withEventState(fields => supabase!.from('events')
        .select(`${fields}, ${eventPostSelection}`).in('id', eventIds).eq('status', 'published'));
      if (eventError) throw new Error(eventError.message);
      for (const event of (eventRows ?? []) as unknown as EventRow[]) {
        events.set(event.id, mapEvent(event, publishedEventPostId(event.posts)));
      }
    }
    return rows.filter(row => row.kind !== 'post' || postPreviews.has(sourceId(row))).map((row) => {
      const event = row.kind === 'event' && row.event_id ? events.get(row.event_id) : undefined;
      return {
        id: sourceId(row),
        eventPostId: event?.postId,
        post: row.kind === 'post' ? postPreviews.get(sourceId(row)) : undefined,
        kind: row.kind,
        title: row.title,
        summary: row.kind === 'post' ? parseBodyReferences(postPreviews.get(sourceId(row))?.excerpt ?? row.summary ?? '暂无摘要').text : row.summary ?? '暂无摘要',
        meta: event ? [event.cancelled ? '已取消' : eventFormatLabels[event.format], eventTime(event), event.location || event.region].filter(Boolean).join(' · ') : [resourceKindLabels[row.kind], ...(row.facet_codes ?? []).slice(0, 2)].join(' · '),
      };
    });
  },
};

export const contentRepository = hasSupabaseConfig ? supabaseRepository : fixtureRepository;
