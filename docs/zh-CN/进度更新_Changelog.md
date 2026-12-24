# 进度更新 / Changelog

> 每次打包、Dev 启用或决策变更写一两行。实现细节见 git 历史和 PR。
> 更新日期：2026-12-24

## 2026-12-24

- TestFlight 1.0.0(12) 已提交，源提交 `515772f`（PR #11）：11 号包复测修复、活动取消、本人评论删除。
- Dev：迁移 `202612240001_build12` 已启用。[启用记录](../evidence/build12-activation-20261224.json)
- D-043、D-058、D-060、D-064、D-075、D-082 明确活动取消、本人评论删除、回复优先、他人收藏统计、图片排序及私信临时草稿。

## 2026-12-16

- TestFlight 1.0.0(11)，源提交 `7e52cdb`（PR #10 加一处仅类型的修复），只发给 Cara 本人：弹窗返回与安全区、深色背景、日历对齐、正文框自动伸缩、举报原因与说明分开填写、黑名单头像和回执标签。
- Dev：迁移 `202612160001_safety_history` 已启用。[启用记录](../evidence/safety-history-activation-20261216.json)
- D-084 明确本人黑名单和举报回执可显示的公开信息。举报常见原因可与补充说明一起提交。
- 《产品决策记录》改为只保留现行决定，按功能区分组，编号不变。已被完全取代的条目（D-001–D-003、D-005、D-007、D-009、D-011–D-013、D-021、D-023、D-024、D-028、D-034）已删除，原文在 git 历史中。
- 决策 D-086 记录第一版上线条件（M1–M10）：登录以微信优先、推送放第一版、补内容用有标识的方式且不用 AI 冒充真人，功能性 AI 方向待定。`PROGRESS.md` 记录当前进度。删除了过时的计划、验收记录、草稿和截图，需要时可在 git 提交 `6a9f7c8` 中查看。Cara 决定第一版快照只保留在该提交中（D-066）。

## 2026-12-14

- TestFlight 1.0.0(10)，提交 `5814160`：帖子操作放进底部面板（D-081）、活动开始后可改期（D-082）、外观跟随系统与注册照片（D-085）、举报详情回执。
- Dev：启用 `202612140001_event_edit_receipts`。[回执](../evidence/event-edit-activation-20261214.json)

## 2026-12-13

- TestFlight 1.0.0(9)，提交 `e0615fa`（PR #5），首次包含注销和举报处理。
- Dev：启用 `202612130002_moderation`（D-084）。[回执](../evidence/moderation-activation-20261213.json)
- Dev：启用 `202612130001_account_deletion` 和 `delete-account` 函数（D-083）。[回执](../evidence/account-deletion-activation-20261213.json)

## 2026-11-17 至 11-19

- TestFlight 1.0.0(8)：多图帖子与活动、本人改图、私信操作与分享（D-082）。[回执](../evidence/consolidated-delivery-20261118.json)
- Dev：11 月 19 日一起启用 `202611160005_owned_posts`、`202611170001_post_media_edits`、`202611170002_direct_message_actions`。[回执](../evidence/consolidated-activation-20261119.json)
- TestFlight 1.0.0(7)：混合推荐（D-075）和第一轮真机反馈修改。[回执](../evidence/compatibility-delivery-20261117.json)
- Dev：启用 `202611160001_search_filters`、`202611160002_post_cover_text`、`202611160003_post_mentions`、`202611160004_post_media_access`。[搜索](../evidence/search-refinement-20261116.json) · [封面](../evidence/cover-copy-refinement-20261116.json) · [提及](../evidence/post-mentions-20261116.json) · [图片权限](../evidence/owned-posts-20261116.json)

## 2026-11-10 至 11-13

- Dev：启用 `202611120001_recommended_feed`（D-075）。[回执](../evidence/recommendations-20261112.json)
- TestFlight 1.0.0(6)：标签发现与浏览统计（D-073）。Dev：启用 `202611100002_discovery_metrics`。[打包](../evidence/discovery-delivery-20261110.json) · [启用](../evidence/discovery-20261110.json)
- TestFlight 1.0.0(5)：预设头像和更平和的登录状态（D-071、D-072）。Dev：启用 `202611100001_avatar_presets`。[打包](../evidence/avatar-states-delivery-20261110.json) · [启用](../evidence/avatar-presets-20261110.json)
- TestFlight 1.0.0(4)：SeaXX 名称与参考小鱼形象（D-070）。[回执](../evidence/brand-delivery-20261110.json)

## 2026-10-19 至 10-23

- 修正 Dev 的注册邮件回跳地址。[回执](../evidence/auth-email-redirect-20261023.json)
- TestFlight 1.0.0(2)、1.0.0(3)：发布界面和输入法问题修复（D-068、D-069）。[2 号包](../evidence/publish-ui-20261022/delivery.json) · [3 号包](../evidence/publish-refinement-20261022/delivery.json)
- 首个 TestFlight 包 1.0.0(1)（D-067）。[回执](../evidence/testflight-first-build-20261019.json)

## 2026-10-15

- 记录 MVP v1 基线（D-066）。[基线](MVP第一版存档.md)
- Dev：启用账号号码、私信图片、互动消息箱和会话管理。[账号号码](../evidence/account-number-activation-20261015.json) · [私信图片](../evidence/direct-chat-media-activation-20261015.json) · [消息箱](../evidence/activity-inbox-activation-20261015.json) · [会话管理](../evidence/chat-inbox-activation-20261015.json)

## 2026-10-02 至 10-14

- Dev：分批经单独批准，执行了从 `202610020001_initial_schema` 到 `202610140002_comment_root_receipts` 的迁移。这些没有单独回执，详情见提交 `6a9f7c8` 中的旧版 Changelog。
