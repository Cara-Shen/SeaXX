# SeaXX 进度

> 所有 agent 开工前先读本文件和 `docs/DECISIONS.md`；完成任务后在同一分支更新本文件。
> 只写有出处的事实，推测标“未核实”。账号、密码、密钥不写进本文件（只放本地 `.private/`）。
> 更新日期：2026-12-16

## 当前阶段

第一版完善 + 单人内测。目标是把第一版做完整、尽量无 bug，阶段末再做详细内测（含双账号），之后才考虑正式上线。上线前必须完成的事项见 [D-086](docs/DECISIONS.md)。

- **已安装版本：** TestFlight 1.0.0(10)，2026-12-14 从提交 `5814160` 用 EAS 打包提交。[记录](docs/evidence/event-edit-activation-20261214.json)
- **后端：** 只有一套 SeaXX Dev，TestFlight 也连它；没有正式环境，也没有备份方案。
- **内测规则：** 内测期间只收集反馈，严重阻塞以外不零散修改、不反复打包；复测结束后统一定下一个包（11 号包）的范围。反馈分类：🔴 Bug / 🟠 体验 / 🔵 视觉 / 🟢 新需求。

## 最近完成

| 日期 | 内容 | 出处 |
| --- | --- | --- |
| 2026-12-14 | 10 号包：活动编辑与改期、举报详情回执、外观跟随系统等（PR #6）；迁移 `202612140001` 已在 Dev 启用（PR #7 记录） | [启用记录](docs/evidence/event-edit-activation-20261214.json)、D-081、D-082、D-085 |
| 2026-12-13 | 举报处理、全站拉黑、敏感词拦截（PR #3、#4）；迁移 `202612130002` 已在 Dev 启用 | [启用记录](docs/evidence/moderation-activation-20261213.json)、D-084 |
| 2026-12-13 | 应用内注销（PR #1、#2）；迁移 `202612130001` 和 `delete-account` 函数已在 Dev 启用 | [启用记录](docs/evidence/account-deletion-activation-20261213.json)、D-083 |

## 等 Cara 做的事

- 在 10 号包上真机复测，重点：活动编辑与改期、举报回执、首页推荐只显示约 4 篇的问题（推荐只取合格的非示例帖子，见下方 M7；具体原因未逐条核实）。
- 复测后决定 11 号包范围。

## 第一版上线前必须完成（D-086）

| # | 事项 | 状态 |
| --- | --- | --- |
| M1 | 举报处理、全站拉黑、敏感词 | 代码已上线 Dev，处置支持驳回、移除、移除并暂停账号。启用时（12-13）管理员和敏感词表都为空，之后是否配置未核实；计划另建专用 admin 账号（未建） |
| M2 | 用户协议/社区规则、隐私政策、客服邮箱（App 内和 App Store Connect） | App 内已有三份规则正文 v1、注册时勾选同意和服务端同意记录。待补：正式公开网址、客服邮箱（`mobile/src/constants/policies.ts:2-8` 留空）和 App Store Connect 配置 |
| M3 | 正式环境与 Dev 分开，备份和迁移流程 | 未开始；需 Cara 在 Supabase 操作（Cara 愿意开 Pro） |
| M4 | 推送通知：私信、评论回复、@我 | 未开始；`mobile/package.json` 无 `expo-notifications` |
| M5 | 线上热修复（expo-updates / EAS Update） | 未开始；`mobile/package.json` 无 `expo-updates` |
| M6 | 崩溃与错误上报（不含正文和密钥） | 未开始 |
| M7 | 首页推荐：合格内容分页，内容不足时的体验 | 未开始。现在最多返回 30 条、无翻页（`mobile/src/data/recommendation-repository.ts:19-22`）；示例/种子内容已按 D-075 排除（`mobile/supabase/migrations/202612130002_moderation.sql:352-364`），不回填。若要放开示例内容需 Cara 决定 |
| M8 | 新用户引导：选话题，兴趣存云端 | 未开始；现在兴趣只在设置里、存本机（D-075） |
| M9 | 双账号/多人测试、弱网测试 | 进行中：据 Codex 报告，12-15 已用两个 Dev 测试账号做了初步互动（Claude 未核实）。其余见“待真机验收” |
| M10 | 首批真实内容与创始用户 | 运营工作，未开始；方式见 D-086 |

建议项 S2–S7（帖子网页落地页与通用链接、首页“不感兴趣”、App 内意见反馈、最小使用统计、图片自动审核、搜索升级）已认可，可边内测边做，顺序未定。

## 待真机验收

以下功能已在 Dev 启用并进了安装包，但还没有在手机上逐项确认。Cara 的逐项内测清单在 [Google 文档](https://docs.google.com/document/d/1CEpYGTNbuDqUlVKkNvW70J_ACdJEa-CDsQbl2U_HrrE/edit)。

- 10 号包：活动编辑和改期、举报详情回执、外观跟随系统、注册照片（D-081、D-082、D-085）。
- 注销账号、举报与拉黑（D-083、D-084）：需要测试账号。
- 首页推荐与本机话题偏好（D-073、D-075）的实际效果，以及“推荐只有约 4 篇”的问题。
- 第一版基线留下的 5 项日常检查：新注册与邮件回跳、手机改图与草稿发帖、评论点赞收藏关注的保存、私信图片与帖子卡片、编辑主页与键盘手势。详见 [v1 基线](docs/releases/MVP_V1_20261015.md#evidence-and-carried-limitations)。
- 双账号初步互动（据 Codex 报告，12-15 完成，Claude 未核实）：关注、点赞收藏、评论通知、私信去重、已读与撤回。当时只有一台真机，另一边用独立会话。
- 留到阶段末（M9）：两台手机同时在线、多人验收、互关菜单外观。
- 断网与恢复，分两种情况测：①普通断网：重连后补收消息，切到后台不误标已读；②服务端已提交但响应丢失：先查回执，用同一 token 重试只入库一次，不自动重发（`mobile/src/data/messaging-repository.ts:34,53-56`）。
- 发现功能贴近实机的验收：标签草稿恢复，以及详情浏览量计数（规则见 D-073 和 `mobile/supabase/migrations/202611100002_discovery_metrics.sql:69-113`）。

## 10 号包已知问题

据 Codex 记录，本地已有候选修复，但尚未推送、未进包，需要另开代码 PR 并在真机复验：

- 关于页无法返回（`mobile/src/app/settings.tsx:64-66`）。
- 深色模式下有白底（`mobile/src/components/product-ui.tsx:36`）。
- 活动日历错列（`mobile/src/components/event-time-picker.tsx:25-27,38`）。

## 暂缓的反馈（待排期）

- 发帖和改帖的正文框是固定高度（`mobile/src/components/publish-composer.tsx:504`、`mobile/src/app/post/[id]/edit.tsx:339`）。
- 黑名单只显示昵称和首字占位，没有实际头像和公开账号号；无昵称时显示内部 ID 前八位（`mobile/src/app/safety-history.tsx:33,51-54`）。
- 评论和私信的举报回执只显示八位编号（`mobile/supabase/migrations/202612140001_event_edit_receipts.sql:70-75`）。
- 举报原因和说明共用一个值（`mobile/src/components/report-reasons.tsx:5-10`、`mobile/src/app/person-actions.tsx:56`）。

## Dev 数据现状

- Dev 里有 8 个明确标注为虚构、不能登录的示例人物（`xx_0000001`–`xx_0000008`）和 24 篇示例帖。清理要按 `mobile/content/` 里的批次清单逐条做，不能按昵称批量删，也不能连带删掉真实讨论。
- 管理员（`app_admins`）在 12-13 启用时为空，之后是否配置未核实。其他测试账号的状态未核实。

## 其他待办

- 发帖不是服务端幂等的：帖子和活动不能保证一起成功或一起失败，响应丢失后也没有可靠的恢复。出错时不要自动重发，也不要删掉候选图片。

- 邮箱验证落地页 `mobile/public/email-confirmed.html` 未托管；`EXPO_PUBLIC_CONFIRMATION_URL` 未配置时沿用 Supabase 默认跳转。托管后进 11 号包，步骤见 `mobile/README.md`。
- `delete-account` 函数仍依赖 legacy `service_role` key；若以后停用 legacy API key，需改用新的 secret key。

## 未决问题

以 `docs/DECISIONS.md` 的 Open Decisions 为准。近期相关的：

- 登录方式的接入顺序、费用和身份绑定（方向见 D-086）。
- 功能性 AI 做哪几项，待 Cara 与合伙人讨论（候选见 D-086）。
- 举报处理是否增加警告、自动处罚或更多审核员（现有处置见 M1 和 D-084）。
- 商业模式、量化成功指标。

## 协作流程

规则写在根目录 `AGENTS.md` 的 “Collaboration Workflow” 一节。简述：Claude 写方案和审查，Codex 实现；交接靠仓库分支和 PR，审查意见以 PR 评论为准；合并、Dev 启用迁移、打包都要 Cara 批准。
