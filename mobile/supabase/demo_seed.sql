-- SeaXX development demo dataset
-- Safe to re-run: every demo record uses a deterministic UUID or slug.
-- Remove only this dataset with supabase/demo_cleanup.sql.
-- Legacy DEV fixture, not public-launch community activity. Re-runs overwrite
-- demo bodies/profiles and refresh timestamps; do not replay on participated data.
-- Cleanup can cascade to real interactions: read its warnings before any action.
-- The separate 2026-10-12 cold-start pack remains local and is NOT imported here.

begin;

-- Demo-only auth principals. They have no password or identity row and cannot sign in.
insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'demo-linlan@seaxx.invalid', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"林岚"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'demo-zhouyuan@seaxx.invalid', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"周予安"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'demo-chenqing@seaxx.invalid', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"陈清"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'demo-xuzhou@seaxx.invalid', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"许舟"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'demo-songran@seaxx.invalid', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"宋然"}', now(), now())
on conflict (id) do update set
  raw_user_meta_data = excluded.raw_user_meta_data,
  updated_at = now();

insert into public.profiles (
  id, display_name, bio, role_title, region, industry,
  expertise_summary, is_public, is_resource_listed, status
) values
  ('d0000000-0000-4000-8000-000000000001', '林岚', '消费品牌履约运营从业者，关注入仓、库存准确率、退货和 3PL 协作。', '北美履约运营负责人', 'Los Angeles, CA', '消费品牌', '8 年供应链与跨境履约经验，负责过从中国工厂到北美仓配的完整流程。', true, true, 'active'),
  ('d0000000-0000-4000-8000-000000000002', '周予安', '专注 DTC 与内容增长，习惯用小规模实验验证渠道。', 'DTC 增长负责人', 'New York, NY', '消费品牌', '负责 Shopify、邮件生命周期和付费内容协同，擅长把渠道指标还原为真实利润。', true, true, 'active'),
  ('d0000000-0000-4000-8000-000000000003', '陈清', '帮助跨境团队梳理美国税务与财务流程。', '跨境税务顾问', 'San Francisco, CA', '专业服务', '关注销售税、州注册、会计口径与跨境团队的基础财务控制。', true, true, 'active'),
  ('d0000000-0000-4000-8000-000000000004', '许舟', '消费品牌零售与分销渠道从业者。', '北美零售渠道负责人', 'Seattle, WA', '零售与分销', '参与过区域零售测试、分销商合作和全国渠道准备，重视渠道经济模型。', true, false, 'active'),
  ('d0000000-0000-4000-8000-000000000005', '宋然', '负责短视频电商运营和本地内容团队协作。', 'TikTok Shop 品牌运营', 'Los Angeles, CA', '消费品牌', '关注达人样品流程、内容产能、商品页转化和履约体验之间的联动。', true, true, 'active')
on conflict (id) do update set
  display_name = excluded.display_name,
  bio = excluded.bio,
  role_title = excluded.role_title,
  region = excluded.region,
  industry = excluded.industry,
  expertise_summary = excluded.expertise_summary,
  is_public = excluded.is_public,
  is_resource_listed = excluded.is_resource_listed,
  status = excluded.status;

insert into public.organizations (
  id, name, slug, summary, description, website_url, location,
  source_kind, source_url, last_reviewed_at, is_public, status, created_by
) values
  ('d1000000-0000-4000-8000-000000000001', '示例 · Pacific Bridge 履约中心', 'demo-pacific-bridge-fulfillment', 'Demo 数据｜面向成长型消费品牌的南加州仓储与订单履约示例服务商。', '用于验证资源筛选、服务范围和相关内容展示的虚构机构。', 'https://example.com/pacific-bridge', 'Los Angeles, CA', 'admin_entered', 'https://example.com/pacific-bridge', now(), true, 'active', 'd0000000-0000-4000-8000-000000000001'),
  ('d1000000-0000-4000-8000-000000000002', '示例 · Northstar 跨境财税', 'demo-northstar-tax', 'Demo 数据｜为进入美国市场的消费品牌提供基础税务与会计流程梳理。', '用于验证专业服务资源详情的虚构机构。', 'https://example.com/northstar-tax', 'San Francisco, CA', 'admin_entered', 'https://example.com/northstar-tax', now(), true, 'active', 'd0000000-0000-4000-8000-000000000003'),
  ('d1000000-0000-4000-8000-000000000003', '示例 · Cedar Growth Lab', 'demo-cedar-growth-lab', 'Demo 数据｜聚焦 Shopify 与 TikTok Shop 的本地内容和增长实验。', '用于验证营销服务、平台筛选和关联经验的虚构机构。', 'https://example.com/cedar-growth', 'New York, NY', 'admin_entered', 'https://example.com/cedar-growth', now(), true, 'active', 'd0000000-0000-4000-8000-000000000002'),
  ('d1000000-0000-4000-8000-000000000004', '示例 · Retail Compass Partners', 'demo-retail-compass', 'Demo 数据｜帮助消费品牌准备区域零售测试和分销商合作。', '用于验证零售与分销资源路径的虚构机构。', 'https://example.com/retail-compass', 'Seattle, WA', 'admin_entered', 'https://example.com/retail-compass', now(), true, 'active', 'd0000000-0000-4000-8000-000000000004')
on conflict (id) do update set
  name = excluded.name,
  summary = excluded.summary,
  description = excluded.description,
  website_url = excluded.website_url,
  location = excluded.location,
  last_reviewed_at = now(),
  is_public = true,
  status = 'active';

insert into public.organization_roles (organization_id, role_code) values
  ('d1000000-0000-4000-8000-000000000001', 'service_provider'),
  ('d1000000-0000-4000-8000-000000000002', 'service_provider'),
  ('d1000000-0000-4000-8000-000000000003', 'service_provider'),
  ('d1000000-0000-4000-8000-000000000004', 'service_provider')
on conflict do nothing;

insert into public.organization_memberships (organization_id, profile_id, role_label, can_manage, is_public) values
  ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', '示例顾问', true, true),
  ('d1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003', '示例顾问', true, true),
  ('d1000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', '示例顾问', true, true),
  ('d1000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000004', '示例顾问', true, true)
on conflict do nothing;

insert into public.provider_profiles (
  organization_id, service_summary, intended_customer,
  source_kind, source_url, last_reviewed_at
) values
  ('d1000000-0000-4000-8000-000000000001', '仓储、DTC 订单履约、退货检查和基础库存报告。', '月订单量 500–10,000 单、需要南加州节点的成长型消费品牌。', 'admin_entered', 'https://example.com/pacific-bridge', now()),
  ('d1000000-0000-4000-8000-000000000002', '美国公司基础税务、销售税流程和月度会计协作。', '刚进入美国或需要梳理多州业务基础流程的跨境团队。', 'admin_entered', 'https://example.com/northstar-tax', now()),
  ('d1000000-0000-4000-8000-000000000003', '本地内容测试、DTC 增长实验和 TikTok Shop 运营协作。', '已有基础产品验证、准备测试北美内容与转化路径的品牌。', 'admin_entered', 'https://example.com/cedar-growth', now()),
  ('d1000000-0000-4000-8000-000000000004', '区域零售测试、渠道准备和分销合作流程梳理。', '已有稳定供货能力、准备进入美国线下渠道的消费品牌。', 'admin_entered', 'https://example.com/retail-compass', now())
on conflict (organization_id) do update set
  service_summary = excluded.service_summary,
  intended_customer = excluded.intended_customer,
  source_url = excluded.source_url,
  last_reviewed_at = now();

insert into public.provider_service_offerings (id, organization_id, category_code, name, summary) values
  ('d1100000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'warehousing_3pl', '南加州 DTC 履约', '包含入仓、拣配、退货检查和库存日报示例。'),
  ('d1100000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001', 'logistics_customs', '入仓预约协作', '帮助团队统一到仓标签、箱规与预约信息。'),
  ('d1100000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000002', 'tax_accounting', '跨境团队基础财税梳理', '销售税、账务协作与月度结账准备。'),
  ('d1100000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-000000000003', 'marketing_growth', '北美内容增长实验', '从达人样品到商品页转化的轻量测试。'),
  ('d1100000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000004', 'retail_distribution', '区域零售测试准备', '渠道材料、毛利结构和补货能力检查。')
on conflict (id) do update set name = excluded.name, summary = excluded.summary;

insert into public.provider_service_regions (organization_id, region_code, label) values
  ('d1000000-0000-4000-8000-000000000001', 'us-west', '美国西部'),
  ('d1000000-0000-4000-8000-000000000001', 'southern-california', '南加州'),
  ('d1000000-0000-4000-8000-000000000002', 'united-states', '美国'),
  ('d1000000-0000-4000-8000-000000000003', 'united-states', '美国'),
  ('d1000000-0000-4000-8000-000000000004', 'pacific-northwest', '美国西北')
on conflict do nothing;

insert into public.provider_platforms (organization_id, platform_code, label) values
  ('d1000000-0000-4000-8000-000000000001', 'shopify', 'Shopify'),
  ('d1000000-0000-4000-8000-000000000001', 'amazon', 'Amazon'),
  ('d1000000-0000-4000-8000-000000000003', 'shopify', 'Shopify'),
  ('d1000000-0000-4000-8000-000000000003', 'tiktok-shop', 'TikTok Shop'),
  ('d1000000-0000-4000-8000-000000000004', 'retail', '线下零售')
on conflict do nothing;

insert into public.provider_industries (organization_id, industry_code, label) values
  ('d1000000-0000-4000-8000-000000000001', 'consumer-brand', '消费品牌'),
  ('d1000000-0000-4000-8000-000000000002', 'cross-border-commerce', '跨境电商'),
  ('d1000000-0000-4000-8000-000000000003', 'consumer-brand', '消费品牌'),
  ('d1000000-0000-4000-8000-000000000004', 'consumer-brand', '消费品牌')
on conflict do nothing;

insert into public.provider_customer_stages (organization_id, stage_code, label) values
  ('d1000000-0000-4000-8000-000000000001', 'growth', '增长期'),
  ('d1000000-0000-4000-8000-000000000002', 'market-entry', '市场进入期'),
  ('d1000000-0000-4000-8000-000000000003', 'validation', '验证期'),
  ('d1000000-0000-4000-8000-000000000004', 'channel-expansion', '渠道扩展期')
on conflict do nothing;

insert into public.provider_languages (organization_id, language_code, label) values
  ('d1000000-0000-4000-8000-000000000001', 'zh', '中文'),
  ('d1000000-0000-4000-8000-000000000001', 'en', 'English'),
  ('d1000000-0000-4000-8000-000000000002', 'zh', '中文'),
  ('d1000000-0000-4000-8000-000000000002', 'en', 'English'),
  ('d1000000-0000-4000-8000-000000000003', 'zh', '中文'),
  ('d1000000-0000-4000-8000-000000000003', 'en', 'English'),
  ('d1000000-0000-4000-8000-000000000004', 'zh', '中文'),
  ('d1000000-0000-4000-8000-000000000004', 'en', 'English')
on conflict do nothing;

insert into public.tools (
  id, name, slug, summary, website_url, owning_organization_id,
  use_cases, supported_platforms, pricing_note, source_kind,
  source_url, last_reviewed_at, created_by, status
) values
  ('d2000000-0000-4000-8000-000000000001', '示例 · MarginMap 利润看板', 'demo-margin-map', 'Demo 数据｜把广告、履约和退款放在同一订单利润视图中的示例工具。', 'https://example.com/margin-map', null, array['订单利润', '渠道对比', '退款影响'], array['Shopify', 'Amazon'], '示例价格：按月订阅', 'admin_entered', 'https://example.com/margin-map', now(), 'd0000000-0000-4000-8000-000000000002', 'published'),
  ('d2000000-0000-4000-8000-000000000002', '示例 · ReturnLoop 退货追踪', 'demo-return-loop', 'Demo 数据｜记录退货原因、商品状态和二次销售结果的示例工具。', 'https://example.com/return-loop', null, array['退货原因', '质检记录', '库存回流'], array['Shopify'], '示例价格：按退货量计费', 'admin_entered', 'https://example.com/return-loop', now(), 'd0000000-0000-4000-8000-000000000001', 'published')
on conflict (id) do update set
  name = excluded.name,
  summary = excluded.summary,
  use_cases = excluded.use_cases,
  supported_platforms = excluded.supported_platforms,
  status = 'published';

insert into public.events (
  id, title, summary, starts_at, ends_at, timezone, format,
  location_name, address, region, registration_url,
  organizer_organization_id, source_kind, source_url,
  last_reviewed_at, created_by, status
) values
  ('d3000000-0000-4000-8000-000000000001', '示例活动 · 北美消费品牌履约圆桌', 'Demo 数据｜围绕旺季备货、3PL 协作和退货流程的小型线下讨论。', '2026-11-12 18:00:00-08', '2026-11-12 20:00:00-08', 'America/Los_Angeles', 'in_person', 'Los Angeles Demo Venue', '示例地址，不用于实际到访', 'Los Angeles, CA', 'https://example.com/demo-event', 'd1000000-0000-4000-8000-000000000001', 'admin_entered', 'https://example.com/demo-event', now(), 'd0000000-0000-4000-8000-000000000001', 'published')
on conflict (id) do update set
  title = excluded.title,
  summary = excluded.summary,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  status = 'published';

insert into public.posts (
  id, author_id, content_type, primary_topic_code, event_id,
  title, body, outcome_summary, source_url, source_published_on,
  relationship_disclosure, status, published_at
) values
  ('d4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'experience', 'warehousing_fulfillment', null,
   '入仓前统一这三个字段，我们把错发问题降了下来',
   '我们最初把 SKU、箱规和渠道商品编码分别维护在三张表里，仓库收货后经常需要人工猜测对应关系。后来团队在预约入仓前固定检查三项：渠道 SKU、仓内 SKU、外箱标签，并让品牌和仓库共同确认同一份版本。\n\n真正有效的不是增加更多表格，而是明确谁在什么时间确认哪个字段。现在每次新品入仓前都会保留一份冻结版本，异常也能快速回溯。',
   '先统一字段和确认责任，再讨论自动化。', null, null, null, 'published', now() - interval '2 hours'),

  ('d4000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000005', 'question', 'warehousing_fulfillment', null,
   '洛杉矶 3PL 报价差异很大，应该先比较哪些项目？',
   '我们目前月订单量约 1,500 单，SKU 不多，但有组合装和一定比例的退货。收到的方案里，仓租和出库费差距不算大，账号管理费、耗材和退货处理方式却很不一样。\n\n除了每单总成本，我还应该要求服务商提供哪些假设和异常费用？希望有实际迁仓或比价经验的朋友分享检查清单。',
   null, null, null, null, 'published', now() - interval '7 hours'),

  ('d4000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'pitfall', 'logistics_customs', null,
   '低价尾程报价最容易忽略的不是运费，而是异常件规则',
   '我们曾经只按正常妥投价格选择方案，旺季出现地址修改、超尺寸复核和退件后，异常附加费很快超过了最初节省的金额。\n\n后来比价时单独建立异常场景：改址、拦截、偏远地区、退回仓库和索赔时效。报价表必须写清触发条件，而不是只给一个平均价格。',
   '用异常场景而不是平均单价比较尾程方案。', null, null, null, 'published', now() - interval '1 day'),

  ('d4000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000004', 'industry_update', 'platforms_marketplaces', null,
   '读平台政策更新时，我会先核对这四个履约字段',
   '平台政策更新很容易被标题带偏。我通常先回到原始页面，核对生效日期、适用站点、适用商品范围，以及是否影响现有库存。\n\n这条内容用于演示行业动态的来源和日期字段，不代表真实平台政策；正式内容必须链接到可核验的一手来源。',
   '先确认适用范围，再判断是否需要行动。', 'https://example.com/demo-policy-update', '2026-09-28', null, 'published', now() - interval '2 days'),

  ('d4000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000001', 'resource_recommendation', 'warehousing_fulfillment', null,
   '一个适合成长型品牌的 3PL 沟通模板',
   '我把第一次沟通拆成业务结构、订单特征、库存特征和异常处理四部分。先让对方明确哪些服务是标准流程、哪些需要定制，再进入价格讨论。\n\n示例机构 Pacific Bridge 仅用于验证资源关联和展示，不构成真实推荐。',
   '先确认流程适配，再进入价格比较。', null, null, 'Demo 数据：作者与示例机构存在演示用关联，不代表真实合作或平台背书。', 'published', now() - interval '3 days'),

  ('d4000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000005', 'experience', 'marketing_growth', null,
   '达人样品寄出后，我们用一张表解决了内容失联',
   '过去样品寄出后，运营、仓库和内容团队各自记录状态，导致已经签收的达人仍被重复追问。后来我们只保留一个共享状态：待确认、已寄出、已签收、内容制作、已发布和未继续。\n\n每个状态只保留一个负责人和下次动作日期。表格并不复杂，但让样品成本和内容产出第一次可以对应起来。',
   '状态、负责人和下次动作比更多备注更重要。', null, null, null, 'published', now() - interval '4 days'),

  ('d4000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000003', 'question', 'tax_finance', null,
   '刚开始美国销售，什么时候需要正式梳理销售税？',
   '团队目前通过 Shopify 和一个平台销售，订单量还不大，但库存会进入多个州。我们希望在业务快速增长前把责任边界弄清楚。\n\n想了解大家通常在哪个阶段开始让专业人士检查 nexus、平台代征和自主申报范围，以及内部至少需要保留哪些订单数据。',
   null, null, null, null, 'published', now() - interval '5 days'),

  ('d4000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000003', 'pitfall', 'legal_compliance', null,
   '服务合同只写月费，往往最容易在退出时产生争议',
   '合作开始时我们通常关注价格和交付内容，却容易忽略数据导出、库存移交、账号权限和终止后的协作周期。\n\n现在评审长期服务合同时，会单独检查退出流程：需要提前多久通知、哪些数据必须导出、未完成订单如何处理，以及双方如何确认最终余额。',
   '把退出流程当成采购时的必填项。', null, null, null, 'published', now() - interval '6 days'),

  ('d4000000-0000-4000-8000-000000000009', 'd0000000-0000-4000-8000-000000000004', 'experience', 'retail_distribution', null,
   '第一次做区域零售测试，我们没有先追求门店数量',
   '第一轮测试只选择了少量门店，并提前约定补货频率、陈列反馈和退货数据。这样做虽然覆盖面小，却能看清单店动销和补货节奏。\n\n如果一开始就追求更大的门店数，团队很容易在库存和促销上投入过多，却无法解释真实表现。',
   '先验证单店模型，再扩大渠道覆盖。', null, null, null, 'published', now() - interval '7 days'),

  ('d4000000-0000-4000-8000-000000000010', 'd0000000-0000-4000-8000-000000000002', 'experience', 'product_localization', null,
   '把中文卖点翻成英文之前，我们先删掉了三分之一',
   '最初的英文商品页保留了所有中文卖点，信息很多，但用户很难快速理解核心价值。后来我们先按购买决策重新排序，只保留最关键的问题、差异和使用证据，再进行本地表达。\n\n本地化并不是逐句翻译，而是重新决定用户需要按什么顺序理解产品。',
   '先重组信息，再进行语言本地化。', null, null, null, 'published', now() - interval '8 days'),

  ('d4000000-0000-4000-8000-000000000011', 'd0000000-0000-4000-8000-000000000002', 'resource_recommendation', 'software_tools', null,
   '利润看板最重要的不是更多图表，而是统一订单口径',
   '在选择利润工具前，我们先定义收入、折扣、广告、履约、退款和平台费用的订单级口径。只有这些字段统一后，工具展示的渠道对比才有意义。\n\nMarginMap 是虚构的 Demo 工具，仅用于验证工具详情和相关内容关联。',
   '工具之前，先建立团队共同认可的利润口径。', null, null, 'Demo 数据：示例工具为虚构对象，不构成真实产品推荐。', 'published', now() - interval '9 days'),

  ('d4000000-0000-4000-8000-000000000012', 'd0000000-0000-4000-8000-000000000001', 'event', 'events_networking', 'd3000000-0000-4000-8000-000000000001',
   '示例活动：一起拆解旺季履约中的三个常见断点',
   '这是一条用于验证活动内容、资源目录和搜索关联的 Demo 帖子。讨论将围绕备货判断、3PL 信息交接和退货回流三个场景展开。\n\n活动名称、地点和报名链接均为示例，不用于实际报名或到访。',
   '用三个具体流程检验跨团队协作。', null, null, null, 'published', now() - interval '10 days'),

  ('d4000000-0000-4000-8000-000000000013', 'd0000000-0000-4000-8000-000000000004', 'question', 'recruiting_team', null,
   '北美第一位本地运营，应该优先招聘全职还是顾问？',
   '团队已经有国内运营，但本地渠道合作和线下执行缺少负责人。需求还没有稳定到每天都有固定工作量。\n\n想了解其他品牌如何判断第一位本地成员的用工方式，以及应该先验证哪些职责，再决定是否招聘全职。',
   null, null, null, null, 'published', now() - interval '11 days'),

  ('d4000000-0000-4000-8000-000000000014', 'd0000000-0000-4000-8000-000000000003', 'experience', 'payments', null,
   '对账总是差一点，最后发现问题出在时间口径',
   '财务按结算到账日记录收入，运营按订单支付日看销售，退款又按处理日出现。三个口径都没有错，但放在同一张报表里就无法核对。\n\n后来团队保留订单日、结算日和退款日三个字段，并明确每张报表回答的问题，对账差异才真正变得可解释。',
   '先明确报表的时间口径，再讨论数字差异。', null, null, null, 'published', now() - interval '12 days')
on conflict (id) do update set
  title = excluded.title,
  body = excluded.body,
  outcome_summary = excluded.outcome_summary,
  source_url = excluded.source_url,
  source_published_on = excluded.source_published_on,
  relationship_disclosure = excluded.relationship_disclosure,
  status = 'published',
  published_at = excluded.published_at;

insert into public.post_organizations (post_id, organization_id, relationship_label) values
  ('d4000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000001', '文中示例资源'),
  ('d4000000-0000-4000-8000-000000000007', 'd1000000-0000-4000-8000-000000000002', '相关专业服务'),
  ('d4000000-0000-4000-8000-000000000009', 'd1000000-0000-4000-8000-000000000004', '相关渠道服务')
on conflict do nothing;

insert into public.post_tools (post_id, tool_id, relationship_label) values
  ('d4000000-0000-4000-8000-000000000011', 'd2000000-0000-4000-8000-000000000001', '文中示例工具'),
  ('d4000000-0000-4000-8000-000000000003', 'd2000000-0000-4000-8000-000000000002', '相关退货记录工具')
on conflict do nothing;

insert into public.post_events (post_id, event_id, relationship_label) values
  ('d4000000-0000-4000-8000-000000000012', 'd3000000-0000-4000-8000-000000000001', '活动详情')
on conflict do nothing;

insert into public.post_tags (post_id, tag_id)
select mapping.post_id, t.id
from (values
  ('d4000000-0000-4000-8000-000000000001'::uuid, 'supply-chain'),
  ('d4000000-0000-4000-8000-000000000001'::uuid, 'los-angeles'),
  ('d4000000-0000-4000-8000-000000000002'::uuid, 'los-angeles'),
  ('d4000000-0000-4000-8000-000000000002'::uuid, 'operations'),
  ('d4000000-0000-4000-8000-000000000003'::uuid, 'supply-chain'),
  ('d4000000-0000-4000-8000-000000000004'::uuid, 'walmart'),
  ('d4000000-0000-4000-8000-000000000005'::uuid, 'consumer-brand'),
  ('d4000000-0000-4000-8000-000000000006'::uuid, 'tiktok-shop'),
  ('d4000000-0000-4000-8000-000000000006'::uuid, 'marketing'),
  ('d4000000-0000-4000-8000-000000000007'::uuid, 'shopify'),
  ('d4000000-0000-4000-8000-000000000008'::uuid, 'consumer-brand'),
  ('d4000000-0000-4000-8000-000000000009'::uuid, 'wholesale'),
  ('d4000000-0000-4000-8000-000000000010'::uuid, 'dtc'),
  ('d4000000-0000-4000-8000-000000000011'::uuid, 'shopify'),
  ('d4000000-0000-4000-8000-000000000013'::uuid, 'operations'),
  ('d4000000-0000-4000-8000-000000000014'::uuid, 'operations')
) as mapping(post_id, tag_slug)
join public.tags t on t.slug = mapping.tag_slug
on conflict do nothing;

insert into public.comments (id, post_id, author_id, body, status, created_at) values
  ('d5000000-0000-4000-8000-000000000001', 'd4000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', '建议把退货处理、耗材、最低月费和系统对接费单独拉出来比较，最好再用一个真实订单月做回算。', 'published', now() - interval '6 hours'),
  ('d5000000-0000-4000-8000-000000000002', 'd4000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003', '如果库存跨州，还可以顺便问清楚仓网变化会不会影响团队后续的税务判断。', 'published', now() - interval '5 hours'),
  ('d5000000-0000-4000-8000-000000000003', 'd4000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000002', '我们先保留了订单、退款、发货州和平台代征信息，之后和顾问沟通效率高很多。', 'published', now() - interval '4 days'),
  ('d5000000-0000-4000-8000-000000000004', 'd4000000-0000-4000-8000-000000000013', 'd0000000-0000-4000-8000-000000000005', '可以先用三个月顾问项目验证本地渠道合作和执行职责，再决定是否转为全职岗位。', 'published', now() - interval '8 days')
on conflict (id) do update set body = excluded.body, status = 'published';

commit;
