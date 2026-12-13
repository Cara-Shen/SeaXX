// Optional self-description, not a fixed taxonomy or a verified qualification.
export const PROFILE_ROLES = ['品牌主理人', '跨境卖家', '电商运营', '内容与达人运营', '市场与增长', '供应链与物流', '产品与设计', '服务提供者', '自由职业者', '电商新人'] as const;

// Presentation only: preserve seed biographies and restricted cleanup markers.
export function displayRole(role?: string | null) {
  return (role ?? '').replace(/^示例角色[：:]\s*/, '').trim();
}
