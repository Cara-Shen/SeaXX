# SeaXX 文档入口

当前阶段、待办和待验收事项见[进度](../PROGRESS.md)。本目录只描述现行产品；过去的方案和讨论在 git 历史和 PR 里。

| 要了解什么 | 中文摘要 | 开发规格 |
| --- | --- | --- |
| 定位与范围 | [产品方向](zh-CN/产品方向总结.md)、[范围](zh-CN/MVP范围.md) | [Overview](PRODUCT_OVERVIEW.md)、[Scope](MVP_SCOPE.md) |
| 页面与视觉 | [品牌规范](zh-CN/品牌与配色规范.md) | [Architecture](INFORMATION_ARCHITECTURE.md)、[Design](DESIGN_PRINCIPLES.md)、[Brand](BRAND_GUIDE.md) |
| 数据与分类 | [内容分类](zh-CN/内容分类与资源字段.md) | [Data model](DATA_MODEL.md)、[Taxonomy](TAXONOMY_AND_FIELDS.md) |
| 推荐、发现与商业化方向 | [发现规划](zh-CN/第二阶段发现与商业化规划.md) | [Discovery](DISCOVERY_AND_COMMERCIALIZATION.md) |
| 技术选型 | [移动端](zh-CN/技术决策_移动端.md)、[后端与搜索](zh-CN/技术决策_后端与搜索.md) | [ADR-001](architecture/ADR-001-mobile-client.md)、[ADR-002](architecture/ADR-002-backend-platform.md) |
| 现行决策与未决项 | [决策记录](zh-CN/产品决策记录.md) | [Decisions](DECISIONS.md) |
| 版本、启用与回执 | [进度记录](zh-CN/进度更新_Changelog.md) | [Changelog](CHANGELOG.md)、[回执](evidence/)（回执内容保持原样。原先纳入版本控制的截图等附件可在提交 `6a9f7c8` 中查找；回执里提到的本机临时日志不保证留存） |
| 第一版基线（2026-10-15） | [v1 存档](zh-CN/MVP第一版存档.md) | [Baseline](releases/MVP_V1_20261015.md) |

## 维护原则

规则见根目录 `AGENTS.md` 的 Documentation Discipline。简言之：只写现状，被推翻的设计直接改写或删除，讨论留在 PR。

已执行的迁移、云端数据、权限和恢复保护不是杂物，改动仍需相应授权。第一版快照不在当前目录，见提交 [`6a9f7c8fa37f58b3a91ef21ab9892d662c583a31`](https://github.com/Cara-Shen/seaxx/tree/6a9f7c8fa37f58b3a91ef21ab9892d662c583a31/deliverables/mvp-v1-20261015)。
