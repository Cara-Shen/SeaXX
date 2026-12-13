# Demo Build Plan

> Implementation-facing plan  
> Status: Web QA publication and messaging cloud activation verified; live/native acceptance pending | Updated: 2026-10-08

## Active Implementation Plan

The resource-focused plan below is archived after the approved social reset in D-025. Current product requirements are in `PRODUCT_OVERVIEW.md`, `MVP_SCOPE.md`, and `INFORMATION_ARCHITECTURE.md`.

Cold-start preparation on 2026-10-12 is local review only: [Community Cold Start Content Proposal](COLD_START_CONTENT.md) separates eight fictional persona specifications/24 samples from eight real-team opening drafts. No accounts or posts imported. Cloud import needs a scoped batch confirmation. Do not run the legacy Demo cleanup after real participation: its parent-row deletes can cascade to real comments/saves. Launch continues to rely on authentic founding participation, not fabricated activity. The dated verification bullets below are historical; current acceptance is in the Completion Plan.

Use [MVP Completion Plan](MVP_COMPLETION_PLAN.md) for the finite functional handoff: content/account → persistent messaging/people → events/groups/safety → native acceptance and owner review. These are stages, not a four-turn or calendar promise; open policies still require confirmation.

- Direct chat without mutual follows is approved. Its migration was approved and applied to SeaXX Dev on 2026-10-08; hosted grants/RLS/publication and read-only client empty states pass. Fake inbox/activity is removed. Next messaging step is separately approved test-account preparation and two-account live QA; see `QA_DIRECT_MESSAGING.md`. Follow/push/retention/event membership remain open.

- Completed the image-publishing Web journey, square Home previews, and public Person pages.
- Connected Community to public peers and published upcoming events, with direct author/profile and event/post navigation.
- Completed event-search-to-post navigation and canonical external event links, without introducing RSVP or event membership rules.
- Corrected event-composer time/link validation and separate canonical participation/registration persistence; optional links remain optional.
- Implemented the client recovery request/callback/password forms; cloud redirect approval, email delivery, and device validation remain pending.
- Applied the approved owner-scoped editing migration to SeaXX Dev and verified text/topic/tag/search synchronization in an authenticated rollback-only QA transaction. Existing posts are unchanged; client Save click-through remains to be verified.
- Added unsaved-change protection to owned-post editing and verified text/tag reminders, retained input on Continue Editing, and 390/320-point layouts. Native back gestures and browser refresh/close warnings still require validation.
- Added isolated inline profile forms, Cancel/Sign Out protection, tab-switch retention, failed-load Retry, and adjacent validation feedback. No cloud profile write was submitted; actual network-save and native-device validation remain pending.
- Separated Post/Event inputs and verified mode/tab retention, independent tags, local invalid-event rejection, and mock submission/reset protections. No new post/event was published; real network/picker/back-navigation and native-device checks remain pending.
- After explicit approval on 2026-10-07, verified one new QA image post through the real Web picker, pending-submit controls, refreshed detail persistence, Home/Profile reads, and its unique search result. The 2026-10-06 statement above describes the earlier safeguard-only stage. Editing of the new post, already-mounted list refresh, live network failures, and native checks remain pending; see `QA_PUBLISHING.md`.
- Current verification: mobile layouts, public profile fields, published-only person content, missing-person states, and search-to-person navigation.
- Added comment/save single-flight guards, confirmed server results, scope isolation, local Unicode validation and adjacent feedback. 73 regression tests/type/lint/iOS export pass; 390/320-point invalid-comment checks retain input without cloud writes. Live interaction/network/native verification remains pending.
- Next: close content/account live verification and confirm messaging/relationship rules, then implement persistent messaging and lightweight event groups/safety before final native acceptance. Follow semantics and event membership remain open decisions. Home filtering and unread/online indicators must not pass acceptance while display-only or simulated.

## Archived Implementation Status (2026-10-02)

- Slice 0 is in progress: the mobile project, route structure, environment contract, Supabase client and authentication boundaries, checked-in migrations, RLS baseline, derived resource/search read models, and seed taxonomy exist. An independent hosted `SeaXX Dev` project is configured and the reviewed migrations are applied.
- Slice 1 has a validated interface skeleton with loading, empty, and error states. It uses fixtures without cloud configuration and real Supabase reads when configured.
- Authenticated profile editing, post publishing, saves, comments, personal published/saved lists, and basic owned-post editing are connected. Generated database types, canonical Event creation, account recovery, taxonomy/tag editing, analytics, and moderation remain pending.

## Objective

Build a mobile-first Demo that validates the approved product model:

`Information -> Discovery -> Resources -> Connection`

The Demo should prove that users can move from a concrete need to useful public knowledge, evaluate a relevant resource with context, and continue through an external contact channel. It is not a production-scale social network or marketplace.

## Approved Interaction Baseline

- Five primary destinations: Home, Discover, Publish, Resources, and Profile.
- Two-column masonry-style Home feed.
- Structured Discover landing rather than a duplicate feed.
- Task-oriented Resources landing with categories, resource results, and contextual content.
- One shared search system with global, topic-exploration, and resource-search modes.
- Content and resource detail connected through authors, topics, companies, providers, and events where relevant.
- External handoff for deeper communication.
- iOS is the first Demo and validation target; Android is a confirmed later target.

## Build-Blocking Decisions

Record these decisions before creating the corresponding production schema or interface:

Resolved foundations:

- Client: React Native + Expo + TypeScript, Expo Router, and Expo development builds; iOS ships first and Swift is an isolated native escape hatch.
- Backend: Supabase hosted PostgreSQL, Auth, Storage, RLS, checked-in SQL migrations, and PGroonga for the initial Chinese/English search index.
- Product data: attributed publishing, one type plus one primary topic per post, one Organization identity with provider extensions, canonical Events, and the initial resource fields documented in `docs/TAXONOMY_AND_FIELDS.md`.

1. Analytics, error monitoring, and administrative moderation approach.
2. Exact search grouping and ranking within the accepted contextual modes.
3. Provider verification or recommendation mechanisms, if ever introduced after MVP.

Do not block the Demo on unresolved pricing, advanced ranking, ratings, verification, or long-term scale architecture. Keep those areas explicit and reversible.

## Delivery Slices

### Slice 0 — Product and engineering foundation

- Detailed mobile UI specification and design tokens.
- Reusable component inventory and state definitions.
- Technology decision record and initial architecture.
- Data-model draft, API contracts, and migration strategy.
- Development, test, and Demo environments.
- Realistic seed-data structure and import path.

### Slice 1 — Read and discover

- App shell and five-destination navigation.
- Home, Discover, and Resources landing states.
- Post and resource cards.
- Loading, empty, error, and offline-aware states.
- Seeded read-only data.

### Slice 2 — Core vertical slice

- Global, topic, and resource search modes.
- Understandable keyword matching, grouping, and filters.
- Post detail and resource detail.
- Relationships among content, people, companies/providers, and topics.
- External-contact handoff with clear source and consent handling.
- Search-query, result-click, and no-result analytics events.

### Slice 3 — Contribution and retention

- Authentication and basic profile.
- Content-type selection, create/edit, preview, and publish.
- Minimum approved metadata for discovery.
- Save, published-content list, and basic comments.

### Slice 4 — Operations and safeguards

- Report, hide, remove, and basic administrative review.
- Seed-content and resource-profile management.
- Permission checks and owned-content editing.
- Error monitoring and operational audit information.

### Slice 5 — Validation readiness

- Accessibility and mobile usability pass.
- Test coverage for primary journeys and permissions.
- Performance check with realistic content density.
- Seed-user usability script and evidence capture.
- Documented known limitations and deferred decisions.

## First Vertical Slice

Implement this path before completing every standalone screen:

1. User searches for `LA warehouse` or enters Resources from the same need.
2. Results distinguish useful public content from actionable resources.
3. User opens a practical post and follows its related resource.
4. Resource detail explains service scope, customer fit, source/update status, related people, and related content.
5. User chooses an external contact method.
6. The system records the search, selected result type, resource-detail view, and external-handoff action.

This slice exercises the product's differentiating relationship model and exposes data-model problems earlier than building screens in isolation.

## Definition of Ready for Demo Coding

- Build-blocking decisions are recorded in `docs/DECISIONS.md`.
- High-detail specifications exist for the first vertical slice.
- The initial taxonomy and resource fields are approved for the Demo.
- Data entities, relationships, permissions, and source-of-truth rules are documented.
- Acceptance criteria cover the happy path and loading, empty, error, and permission states.
- Seed data is sufficient to make search and resource context meaningful.
- No interface implies unapproved verification, endorsement, rating, or safety guarantees.

## Definition of Demo Complete

The Demo is complete when the approved primary journeys work end to end with realistic seed data, basic moderation and permissions exist, important interaction states are handled, and the explicit MVP exclusions remain excluded. Production readiness and commercial launch require separate decisions.
