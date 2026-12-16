# SeaXX 项目记录入口

## 当前状态

- **基线：** MVP v1，2026-10-15存档；不代表公开上线或全部真机验收。
- **版本进度**　单人复测使用 TestFlight 1.0.0(10)，从提交 `5814160` 打包，真机复测待做。待办与上线前事项见[进度](../PROGRESS.md)。[本轮变更](CHANGELOG.md) · [打包前核对](../mobile/README.md)
- **后台／本地：** D-073统计、D-075轻量首页混合推荐只读迁移均已在Dev准确获批启用、保全／只读核对通过；本机偏好已验证并交付1.0.0(7)，推荐效果／真机待验。[验收与待办](QA_DISCOVERY.md)。
- **代码整理：** 现有功能分区检查及精简完成；456项自动回归、77项本机组件检查和iOS／Web导出通过，不替代真机验收或新包交付。[范围与证据](evidence/code-maintenance-20261112.json)。
- **单人内测**　原始清单保持不变。综合推荐与最新发布的数量差异尚未逐条核对。新包先复测单人流程，双账号互动测试暂缓。
- **账号与举报**　Dev 已有[账号注销](evidence/account-deletion-activation-20261213.json)和[举报审核](evidence/moderation-activation-20261213.json)的启用记录。10 号包的活动编辑和本人举报详情另需启用新迁移。
- **启用证据：** 005帖子管理、202611170001本人改图及202611170002私聊操作于UTC2026-11-19T11:13:36.75699Z一并在Dev提交；原内容／文件与相关权限核对通过。[启用核对](evidence/consolidated-activation-20261119.json)。已应用迁移不重放。
- **下一阶段**　双账号验证和小范围试用仍待安排，不扩大分发或授予管理权限。[计划](PHASE_2_PLAN.md)

## 按需阅读

| 要了解什么 | 中文摘要 | 开发规格 |
| --- | --- | --- |
| 当前定位与范围 | [产品方向](zh-CN/产品方向总结.md)、[范围](zh-CN/MVP范围.md) | [Overview](PRODUCT_OVERVIEW.md)、[Scope](MVP_SCOPE.md) |
| 页面与视觉 | [品牌规范](zh-CN/品牌与配色规范.md) | [Architecture](INFORMATION_ARCHITECTURE.md)、[Design](DESIGN_PRINCIPLES.md)、[Brand](BRAND_GUIDE.md) |
| 本批发现功能与后续方向 | [发现规划](zh-CN/第二阶段发现与商业化规划.md)、[第二阶段计划](zh-CN/第二阶段计划.md) | [Discovery](DISCOVERY_AND_COMMERCIALIZATION.md)、[Phase 2](PHASE_2_PLAN.md) |
| 重要决定与未定项 | [决策记录](zh-CN/产品决策记录.md) | [Decisions](DECISIONS.md) |
| 第一版基线 | [v1存档](zh-CN/MVP第一版存档.md) | [Baseline](releases/MVP_V1_20261015.md) |
| 追查开发／验收历史 | [进度记录](zh-CN/进度更新_Changelog.md) | [Changelog](CHANGELOG.md)、[证据](evidence/) |

## 维护原则

当前说明直接更新，不堆“补充／取代”段落；只有重要决策、版本及安全证据需要存档。确认引用和测试后可清除闲置本地材料，不靠猜测删除代码。

云端数据、已执行迁移、权限、恢复保护和固定版本归档不是杂物；操作仍需相应范围授权。`sources/`只读。v1归档是[文件快照](../deliverables/mvp-v1-20261015/README.md)，不是数据库或用户图片备份。
