insert into public.organization_role_types (code, label_zh, label_en) values
  ('brand', '品牌', 'Brand'),
  ('service_provider', '服务商', 'Service provider'),
  ('platform', '平台', 'Platform'),
  ('community', '社区', 'Community'),
  ('other', '其他组织', 'Other')
on conflict (code) do update set label_zh = excluded.label_zh, label_en = excluded.label_en;

insert into public.resource_categories (code, label_zh, label_en, sort_order) values
  ('warehousing_3pl', '海外仓 / 3PL', 'Warehousing / 3PL', 10),
  ('logistics_customs', '物流 / 清关', 'Logistics / Customs', 20),
  ('tax_accounting', '税务 / 会计', 'Tax / Accounting', 30),
  ('legal_compliance', '法律 / 合规', 'Legal / Compliance', 40),
  ('marketing_growth', '营销 / 增长', 'Marketing / Growth', 50),
  ('platform_services', '平台服务', 'Platform Services', 60),
  ('retail_distribution', '零售 / 分销', 'Retail / Distribution', 70),
  ('recruiting_hr', '招聘 / 人力资源', 'Recruiting / HR', 80),
  ('payments_finance', '支付 / 金融', 'Payments / Finance', 90),
  ('software_tools', '软件工具', 'Software Tools', 100),
  ('events_communities', '活动 / 社区', 'Events / Communities', 110)
on conflict (code) do update set label_zh = excluded.label_zh, label_en = excluded.label_en, sort_order = excluded.sort_order;

insert into public.topics (code, label_zh, label_en, description, sort_order) values
  ('platforms_marketplaces', '平台与电商渠道', 'Platforms & Marketplaces', 'Amazon、TikTok Shop、Shopify、Walmart 等平台与渠道。', 10),
  ('retail_distribution', '零售与分销', 'Retail & Distribution', '线下零售、批发、经销与渠道拓展。', 20),
  ('marketing_growth', '营销与增长', 'Marketing & Growth', '获客、内容、广告、转化与增长运营。', 30),
  ('warehousing_fulfillment', '仓储与履约', 'Warehousing & Fulfillment', '仓储、订单履约、退货与履约成本。', 40),
  ('logistics_customs', '物流与清关', 'Logistics & Customs', '运输、清关、关务与跨境物流。', 50),
  ('tax_finance', '税务与财务', 'Tax & Finance', '税务、会计、利润和财务管理。', 60),
  ('legal_compliance', '法律与合规', 'Legal & Compliance', '法规、知识产权、合同与风险提示。', 70),
  ('product_localization', '产品与本地化', 'Product & Localization', '选品、产品验证、定价与本地市场适配。', 80),
  ('recruiting_team', '招聘与团队', 'Recruiting & Team', '跨境团队搭建、招聘与协作。', 90),
  ('payments', '支付', 'Payments', '支付工具、收款和资金流程。', 100),
  ('software_tools', '软件与工具', 'Software & Tools', '跨境业务软件、数据与效率工具。', 110),
  ('events_networking', '活动与行业连接', 'Events & Networking', '行业活动、社区与专业连接。', 120)
on conflict (code) do update set
  label_zh = excluded.label_zh,
  label_en = excluded.label_en,
  description = excluded.description,
  sort_order = excluded.sort_order;

insert into public.tags (slug, label, dimension) values
  ('amazon', 'Amazon', 'platform'),
  ('tiktok-shop', 'TikTok Shop', 'platform'),
  ('shopify', 'Shopify', 'platform'),
  ('walmart', 'Walmart', 'platform'),
  ('costco', 'Costco', 'channel'),
  ('dtc', 'DTC', 'channel'),
  ('wholesale', '批发', 'channel'),
  ('los-angeles', '洛杉矶', 'region'),
  ('new-york', '纽约', 'region'),
  ('consumer-brand', '消费品牌', 'industry'),
  ('operations', '运营', 'function'),
  ('marketing', '营销', 'function'),
  ('supply-chain', '供应链', 'function')
on conflict (slug) do update set label = excluded.label, dimension = excluded.dimension;
