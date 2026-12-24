# Product Overview

> Current product summary · Updated 2026-11-19
> Detailed behavior: [Scope](MVP_SCOPE.md), [Architecture](INFORMATION_ARCHITECTURE.md), [Design](DESIGN_PRINCIPLES.md). History: [Decisions](DECISIONS.md), [Changelog](CHANGELOG.md).

## Positioning

**SeaXX** is a mobile-first community for Chinese-speaking cross-border ecommerce practitioners: founders, operators, professionals and service providers. People discover peers, share experience and needs, organize events and continue conversations.

The core loop is **People → Conversation → Relationship → Opportunity**. Useful resources emerge from members' participation; SeaXX is not an official knowledge library, verified-provider directory or marketplace.

## Current product

| Destination | Purpose |
| --- | --- |
| Home | Two independent masonry columns: media, title, author and real likes. Recommended / Following / Local switch by tap or horizontal swipe. Local uses a manually chosen author region, not GPS. |
| Community | Discover people and upcoming events. Peer cards show avatar, name, role and region. |
| Publish (+) | Album / Camera / Text / Create Event / Drafts. Photos go through basic editing before writing; events have their own composer, up to nine posters and manual/calendar time selection. |
| Messages | Unified direct/event conversation list, interaction shortcuts, personal pinning and confirmed personal history clearing. No All/Direct/Groups filter strip. |
| Profile | Identity, four real social aggregates, Published and private Saved collections, independent editing and Settings. |

Search is a compact header action across posts, people and events. Body hashtags open their actual topic collection; public-person mentions and post references link to current visibility-checked destinations.

## Contribution and relationships

- Posts may use up to nine ordered photos or a generated text cover with optional independent copy. Choose/edit/remove each image, move a cover first and preview it; Detail has a paged gallery and complete-image viewer. Explicit drafts retain all images and originals. Owner media edits use the separately gated service, now approved/active in Dev (D-082).
- Publishing is open: no mandatory topic chooser or separate tagging form. Tags are optional body text; recruitment/collaboration remain ordinary posts, not a jobs system.
- Ordinary-post management is implemented and active in Dev: public/only-me visibility, recoverable Archive/Recycle Bin and private-first restoration. Cancelled events stay public with an in-app label and closed registration. Existing group members retain chat access. Compatibility004 is approved/active in Dev; compatible1.0.0(7) is delivered to existing TestFlight. The owner confirmed8 installed; exact005 and the two D-082 services are now active/independently verified in Dev. Native acceptance remains pending (D-081/D-082).
- Explicit account-local drafts retain text, media and event facts. New creation starts blank; leaving offers Save / Discard / Continue. Drafts are not cloud sync or a backup.
- Comments support likes, continuing replies, private folding, sharing, private saving and reports. Tap replies; long press/More opens actions. Reports collect records, not verdicts.
- Direct chat does not require mutual follows. The new local client supports text, picker-confirmed batches of up to nine private images and current public post/comment references; known receipts prevent repeating confirmed photos. Long press offers quote/forward/personal delete and sender recall within five minutes, retaining a recall notice (D-082; exact backend now approved/active in Dev). Opening a chat does not send or create a conversation; blocks prevent new direct messages.
- Event creators may enable one discussion group; users explicitly join. History and membership are member-only. Group images, calls, files, RSVP and complex administration are not included.
- Post/comment sharing opens an app-owned sheet. The local update adds recent-conversation shortcuts and explicit recipient confirmation; WeChat/other partner integration remains pending and system sharing is secondary. Shared references recheck current visibility, without stored title/comment snapshots.
- Profiles offer preset/custom self-declared roles, bio and optional company with explicit public opt-in. Company text is not verified employment. Public seven-digit account numbers are separate from editable names. Six selectable ocean avatars and personal photos coexist; existing photos are preserved.
- Following/follower/received-post-like/received-post-save totals expose no identity rosters. Received saves count other users only. Saved collections are private. Interaction inbox entries use anonymous likes/saves/follow summaries and currently visible comments/replies. Authors may delete their own comments and leave visible replies in a closed thread. Typed post-@ selection and recipient-only alerts are locally checked and separately approved/active in Dev (D-080), with new package/native acceptance pending; no push or chat/comment @ alerts.

## Discovery: selected Phase 2 slice

Optional rules-first tag suggestions and active-prefix completion assist writing without rewriting text or forcing a label. Rules are not called AI; no AI provider is connected.

Search shows real rolling-seven-day topics; topic pages keep newest-first posts and a discussion/author summary. Qualified Detail views count active logged-in non-authors after at least three seconds, deduplicated per account/post over24 hours. No guest fingerprints, fabricated totals or historical backfill. Only public aggregates are exposed; private dedup state has30-day logical expiry and bounded lazy cleanup, not guaranteed physical deletion at30 days. Unmarked QA exclusions still need an approved manifest.

Home Recommended has a locally verified light hybrid: explicit optional topics, freshness, capped real-feedback proxies and own follows, followed by author/topic diversification and low-feedback recent-content exploration. Settings offers account-local topics and Latest mode. Following, Local and cards remain unchanged. Its exact read-only migration is separately approved/active in Dev with preservation checks; the updated client is delivered in1.0.0(7), with genuine relevance/phone acceptance pending. AI services/budgets, extra measurement and ads remain separate; paid delivery must not alter natural counts. See [Discovery plan](DISCOVERY_AND_COMMERCIALIZATION.md).

## Experience principles

Use a simple white-first interface, reference blue/yellow and the ribbon-fish brand; personal avatars may use other colors. Keep a few familiar destinations, reachable controls and readable content. Preserve input and confirmed content through failures; distinguish loading, empty, failed and uncertain outcomes. Reconcile uncertain writes before retrying.

Implement only what the current need requires. Remove confirmed-unused material and replace obsolete current guidance in place; retain history only where it explains an important decision, release or safety boundary.

## Stage and boundaries

MVP v1 remains the accepted2026-10-15 baseline; its archive is unchanged. Latest TestFlight1.0.0(8) contains D-082 consolidated media/events/Profile/chat/sharing/continuity refinements plus the7 capabilities. Build/submission and actual IPA identity/features/backend/avatar/App Store signing checks pass; Apple confirms VALID / IN_BETA_TESTING, not expired. [Delivery receipt](evidence/consolidated-delivery-20261118.json). Following owner-confirmed8 installation, the three exact Dev migrations committed together at UTC2026-11-19T11:13:36.75699Z; old data/security preservation plus24 related function/permission and role-read checks passed. [Activation](evidence/consolidated-activation-20261119.json). Existing discovery/read-only migrations stay active.

Remaining E–K/M phone feedback is locally implemented as one D-082 batch: media/events, Profile masonry, guarded messaging/sharing and mounted-screen offline retention. Client8 is delivered/installed and the three approved Dev services are active/verified; consolidated phone retest remains pending. Phone acceptance, genuine view behavior, mutual-chat-menu visuals and wider release/safety operations remain open. Local tests and migration checks do not certify every page or authorize public release. Current evidence is linked from the [project index](README.md).

No marketplace payments, complex gamification, live streaming, verified-provider ratings or automatic report penalties. Commercial terms, wider retention/deletion, learned/semantic ranking and model services remain unresolved; initial hybrid weights are tunable heuristics, not proven quality or verification.
