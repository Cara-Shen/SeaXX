import type { CoverStyle } from '@/utils/cover-style';
export type PostPreview = {
  id: string;
  authorId?: string;
  authorRegion?: string;
  authorAvatarUrl?: string;
  publishedAt?: string;
  updatedAt?: string;
  likeCount?: number;
  status?: string;
  type: string;
  topic: string;
  tags?: string[];
  title: string;
  excerpt: string;
  body?: string;
  author: string;
  meta: string;
  coverUrl?: string;
  coverWidth?: number;
  coverHeight?: number;
  coverStyle?: CoverStyle;
  coverText?: string;
  coverKind?: 'generated' | 'image' | 'video';
  mediaCount?: number;
  mediaImages?: { path: string; url?: string; width?: number; height?: number; mimeType?: string }[];
  durationLabel?: string;
  event?: CommunityEvent;
};

export type PublicPerson = {
  id: string;
  name: string;
  role: string;
  region: string;
  industry: string;
  bio: string;
  expertise: string;
};

export type CommunityEvent = {
  cancelled?: boolean;
  updatedAt?: string;
  id: string;
  postId?: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  timezone: string;
  format: 'online' | 'in_person' | 'hybrid';
  location: string;
  region: string;
  onlineUrl?: string;
  registrationUrl?: string;
};

export const people: PublicPerson[] = [
  { id: 'mia-chen', name: 'Mia Chen', role: '品牌运营', region: 'Los Angeles, CA', industry: '消费品牌', bio: '关注北美新品上线和品牌运营。', expertise: '' },
  { id: 'kevin-wu', name: 'Kevin Wu', role: '供应链运营', region: 'Los Angeles, CA', industry: '仓储与履约', bio: '分享海外仓协作和履约经验。', expertise: '' },
  { id: 'lynn', name: 'Lynn', role: '品牌本地化', region: 'New York, NY', industry: '消费品牌', bio: '探索北美市场的内容与品牌表达。', expertise: '' },
  { id: 'momo', name: 'xx', role: '', region: '', industry: '', bio: '', expertise: '' },
];

export type ResourcePreview = {
  id: string;
  kind: string;
  name: string;
  summary: string;
  location: string;
  tags: string[];
};

export const posts: PostPreview[] = [
  {
    id: 'channel-launch-checklist',
    authorId: 'mia-chen',
    type: '经验',
    topic: '渠道与增长',
    title: '北美新品上线前，我会反复检查的 7 件事',
    excerpt: '从渠道节奏、内容素材到客服预案，一份可以直接复用的上线检查思路。',
    author: 'Mia Chen',
    meta: '8 分钟阅读 · 42 收藏',
  },
  {
    id: 'warehouse-contract-pitfalls',
    authorId: 'kevin-wu',
    type: '避坑',
    topic: '物流与履约',
    title: '签海外仓合同前，别漏看这三个费用口径',
    excerpt: '入库、仓租和异常处理费最容易出现理解差异，建议先用真实订单做一次估算。',
    author: 'Kevin Wu',
    meta: '5 分钟阅读 · 31 收藏',
  },
  {
    id: 'brand-localization-question',
    authorId: 'lynn',
    type: '问题',
    topic: '品牌本地化',
    title: '预算有限时，品牌本地化应该先投入哪一部分？',
    excerpt: '团队在包装、官网内容和达人合作之间犹豫，希望听听有实操经验的建议。',
    author: 'Lynn',
    meta: '12 条讨论',
  },
  {
    id: 'tax-update',
    authorId: 'momo',
    type: '行业动态',
    topic: '合规与税务',
    title: '本周值得关注的跨境合规更新',
    excerpt: '把分散的信息整理成行动清单，并标注哪些事项需要继续确认。',
    author: 'xx',
    meta: '昨天更新',
  },
];

export const resources: ResourcePreview[] = [
  {
    id: 'northstar-fulfillment',
    kind: '服务商',
    name: 'Northstar Fulfillment',
    summary: '提供美国西海岸仓储、订单履约与退货处理服务。',
    location: 'Los Angeles, CA',
    tags: ['海外仓', '一件代发', '退货处理'],
  },
  {
    id: 'ava-li',
    kind: '专业人士',
    name: 'Ava Li',
    summary: '专注消费品牌美国市场进入与内容本地化。',
    location: 'New York, NY',
    tags: ['品牌策略', '内容', '消费品'],
  },
  {
    id: 'margin-lens',
    kind: '工具',
    name: 'Margin Lens',
    summary: '用于比较渠道成本、履约费用和单品利润的轻量工具。',
    location: '在线工具',
    tags: ['利润测算', '渠道', '财务'],
  },
];

export const topics = ['渠道与增长', '物流与履约', '品牌本地化', '合规与税务', '团队与招聘'];
