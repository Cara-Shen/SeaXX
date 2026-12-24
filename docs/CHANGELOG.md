# Changelog

> One or two lines per delivered build, Dev activation or decision change. Implementation detail lives in git history and pull requests.
> Last updated: 2026-12-24

## 2026-12-24

- TestFlight 1.0.0(12) submitted from `515772f` (PR #11): build 11 retest fixes, event cancellation and author deletion of comments.
- Dev: `202612240001_build12` activated. [Receipt](evidence/build12-activation-20261224.json)
- D-043, D-058, D-060, D-064, D-075 and D-082 cover event cancellation, author deletion of comments, reply priority, saves by others, photo order and session-only direct drafts.

## 2026-12-16

- TestFlight 1.0.0(11) from `7e52cdb` (PR #10 plus a type-only fix), for the owner only: modal back and safe areas, dark backgrounds, calendar alignment, growing composer, separate report presets and details, block-list avatars and receipt labels.
- Dev: `202612160001_safety_history` activated. [Receipt](evidence/safety-history-activation-20261216.json)
- D-084 clarifies which public details can appear on the personal block list and report receipts. Presets and additional report details can be combined.
- `DECISIONS.md` now holds only decisions in force, grouped by area with original IDs kept. Fully superseded entries (D-001–D-003, D-005, D-007, D-009, D-011–D-013, D-021, D-023, D-024, D-028, D-034) were removed; earlier wording is in git history.
- Decision D-086 records the first-release gate (M1–M10), WeChat-first sign-in direction, push notifications in the first release, labeled content seeding without AI impersonation and the open functional-AI direction. `PROGRESS.md` tracks current status. Superseded plans, acceptance logs, drafts and screenshots were removed; they remain in git history at commit `6a9f7c8`. The owner chose to keep the v1 snapshot only there (D-066).

## 2026-12-14

- TestFlight 1.0.0(10) from `5814160`: post actions in a bottom sheet (D-081), event rescheduling after the start (D-082), system appearance and registration photos (D-085), detailed report receipts.
- Dev: `202612140001_event_edit_receipts` activated. [Receipt](evidence/event-edit-activation-20261214.json)

## 2026-12-13

- TestFlight 1.0.0(9) from `e0615fa` (PR #5), the first build with account deletion and moderation.
- Dev: `202612130002_moderation` activated (D-084). [Receipt](evidence/moderation-activation-20261213.json)
- Dev: `202612130001_account_deletion` and the `delete-account` Edge Function activated (D-083). [Receipt](evidence/account-deletion-activation-20261213.json)

## 2026-11-17 to 11-19

- TestFlight 1.0.0(8): multi-image posts and events, owned media edits, message actions and sharing (D-082). [Receipt](evidence/consolidated-delivery-20261118.json)
- Dev: `202611160005_owned_posts`, `202611170001_post_media_edits` and `202611170002_direct_message_actions` activated together on 11-19. [Receipt](evidence/consolidated-activation-20261119.json)
- TestFlight 1.0.0(7): hybrid recommendations (D-075) and the first round of phone-feedback fixes. [Receipt](evidence/compatibility-delivery-20261117.json)
- Dev: `202611160001_search_filters`, `202611160002_post_cover_text`, `202611160003_post_mentions` and `202611160004_post_media_access` activated. [Search](evidence/search-refinement-20261116.json) · [Covers](evidence/cover-copy-refinement-20261116.json) · [Mentions](evidence/post-mentions-20261116.json) · [Media access](evidence/owned-posts-20261116.json)

## 2026-11-10 to 11-13

- Dev: `202611120001_recommended_feed` activated (D-075). [Receipt](evidence/recommendations-20261112.json)
- TestFlight 1.0.0(6): tag discovery and view metrics (D-073). Dev: `202611100002_discovery_metrics` activated. [Build](evidence/discovery-delivery-20261110.json) · [Activation](evidence/discovery-20261110.json)
- TestFlight 1.0.0(5): avatar presets and calmer sign-in states (D-071, D-072). Dev: `202611100001_avatar_presets` activated. [Build](evidence/avatar-states-delivery-20261110.json) · [Activation](evidence/avatar-presets-20261110.json)
- TestFlight 1.0.0(4): SeaXX name and reference fish identity (D-070). [Receipt](evidence/brand-delivery-20261110.json)

## 2026-10-19 to 10-23

- Email confirmation redirect corrected in Dev Auth settings. [Receipt](evidence/auth-email-redirect-20261023.json)
- TestFlight 1.0.0(2) and 1.0.0(3): publishing UI and native typing fixes (D-068, D-069). [Build 2](evidence/publish-ui-20261022/delivery.json) · [Build 3](evidence/publish-refinement-20261022/delivery.json)
- First TestFlight build, 1.0.0(1) (D-067). [Receipt](evidence/testflight-first-build-20261019.json)

## 2026-10-15

- MVP v1 baseline recorded (D-066). [Baseline](releases/MVP_V1_20261015.md)
- Dev: account numbers, private direct-chat media, interaction inbox and conversation controls activated. [Account numbers](evidence/account-number-activation-20261015.json) · [Chat media](evidence/direct-chat-media-activation-20261015.json) · [Inbox](evidence/activity-inbox-activation-20261015.json) · [Controls](evidence/chat-inbox-activation-20261015.json)

## 2026-10-02 to 10-14

- Dev: migrations from `202610020001_initial_schema` through `202610140002_comment_root_receipts` applied in separately approved batches. No separate receipts; the earlier changelog at commit `6a9f7c8` has the details.
