# Product Decisions

> Record confirmed decisions that constrain design or implementation.  
> Version: 0.3 | Last updated: 2026-12-16

## D-086 — First-release readiness and growth direction

- **Date / authority:** Owner confirmed on 2026-12-13 after reviewing the first-release plan. Recorded 2026-12-16.
- **Release gate:** Complete the following before any public release: report handling, sitewide blocking and text filtering (M1); public rules, privacy policy and support email in the app and App Store Connect (M2); a production environment separate from Dev, with backups and a migration process (M3); push notifications for direct messages, comment replies and mentions (M4); over-the-air JS updates (M5); crash and error reporting that excludes content and secrets (M6); paginated Home recommendations with a usable experience when too few eligible posts exist (M7; sample and seed content stays excluded unless the owner decides otherwise); onboarding topic selection stored in the account (M8); two-account, multi-user and weak-network testing (M9); and initial real content and founding users (M10). Post web pages and universal links, Home "not interested", in-app feedback, minimal usage statistics, automated image review and search upgrades are accepted follow-ups that may proceed during beta.
- **Sign-in:** Support several sign-in methods over time (phone, email, Google, WeChat), with WeChat as the priority because many target users rely on it. App Store guideline 4.8 requires an equivalent option such as Sign in with Apple once Google or WeChat is added. Provider order, timing, credentials, SMS budget and identity linking remain open.
- **Content seeding:** Never use AI to write posts that pose as real people. Seed content through a labeled official editorial account, posts under team members' real names, interviews written up with the subject's consent, licensed reposts and commitments from seed users.
- **AI:** No user-visible AI in the first release and no posting assistant as a first choice. Functional AI for cross-border sellers is a future direction. Candidates (platform policy and appeal explanations, infringement and compliance pre-checks, US tax and company-registration Q&A, listing and ad diagnosis, logistics quote comparison) await the owner's discussion with partners. Any AI provider, data flow or spend still needs separate approval.
- **Rationale:** Apple UGC and privacy requirements, recovery from data loss and the ability to fix and observe the app after release are prerequisites for real users. Community return visits depend on notifications. Labeled seeding keeps the community credible.

## D-085 — System appearance and registration photos

Follow the phone appearance with a dedicated dark palette and unchanged light styling. Preserve authored media colors and in-progress edits across appearance changes. Sign-up allows a temporary local photo preview alongside the fallback preset. Only the same verified account can confirm the upload with Save in Edit Profile. Discard the pending selection on sign-out, account change or app restart. Remove the separate first-login setup screen to avoid asking twice.

## D-084 — Manual moderation and personal blocking

Cara reviews reports in the app, grouped by target, with a 24-hour response target. A report hides that item for its reporter. A block filters the blocked person’s posts, comments and group messages for the blocker, ends mutual follows and restricts new interactions. Only an explicit administrator decision removes content for everyone or suspends an account. Suspended accounts retain access to settings and deletion.

For direct and activity-group messages the reviewer sees the reported message and up to five messages on either side. Whole-conversation reports expose no chat text. A whole-group report with no identifiable subject can only be dismissed. Audit and agreement records retain tombstone references after account closure.

Server-side normalized terms reject matching text on write. Images receive no automated review. This stage uses one reviewer, no automatic penalties, and in-app review rather than external notifications. Public policy URLs, support email, the operational term list and administrator assignment are release prerequisites.

## D-083 — In-app account deletion

Posts, owned events and uploaded images are permanently deleted at account closure. Comments on surviving posts, direct messages and event-group messages are retained under “已注销用户” by default. An explicit option also removes the user’s contributions and replies under their root comments. The other participant’s direct messages remain readable. Settings requires the current password. This decision supersedes the deferral of account closure in D-076 and D-082.

## D-082 — Consolidated Media, Sharing and Normal-Use Refinement

- **Authority:** Owner requests completing the remaining checklist before one full retest. Select E–K and bounded M; carry A providers/closure/admin and future filters/stickers/voice/emoji/quick replies/calls as deferred. L two-account acceptance remains explicitly deferred, not passed.
- **Media/events:** Up to nine ordered images/posters; first-image editing then one composer, append/remove/per-image edit/cover-first selection and full-composition preview. Free crop/pinch/corner-ratio controls retain accessible alternatives and originals. Explicit local drafts commit all bytes before metadata replacement; old single-image drafts stay readable. Detail pages stored images. Event time supports manual input or calendar/hour/minute, retaining timezone/DST checks.
- **Event rescheduling (2026-12-14).** The organizer may reschedule an event that has already started to a future time. A new or changed start must not be in the past. Editing other details can leave the original start unchanged. Rescheduling preserves the elapsed duration when an end time exists and leaves it unset otherwise. After review and confirmation, save the existing event and post together to preserve their links.
- **Owned saves:** Immutable owned candidates and revision-checked atomic text/tag/cover/media-order edits. No overwrite/file purge. Unknown saves lock the form and use read-only reconciliation, not blind retries. Gated media editing requires separately activated D-081 private owner management.
- **Messaging/sharing:** Picker-confirmed photo batches send serially without an extra preview-send step; uncertain receipts stop the batch and retain text/remaining photos. An independent post selector uses liked/saved/own current public posts, no invented history. Sharing uses actual recent direct conversations or public-person search, then explicit recipient confirmation. Store shared post/comment IDs and resolve current visibility; no shared-title/comment snapshots. WeChat remains pending. Long press supports same-thread Quote, Forward, confirmed personal Delete and sender Recall within five server-checked minutes. Delete affects one viewer; recall masks originals/quotes with a notice. Existing copies/forwards cannot be recalled. Incoming photos forward through a new owned private copy.
- **Permissions/retention:** Prepared hide/recall/context tables have no client grants. Restricted calls preserve active membership, blocks, clear cutoffs, immutable send tokens and captured-account checks. Raw/legacy history and image reads honor personal hiding/recall. No physical message/image deletion, automatic cleanup deadline, public friend roster, push or group-media expansion. The owner explicitly approved these exact changes on2026-11-18, then confirmed8 installed/requested activation on19th. The three migrations committed together; old data and intended security boundaries passed preservation/independent verification. Do not replay applied files.
- **Quiet continuity:** Home/Profile use the same two-column hierarchy; confirmed like counts stay visible while opacity changes. Retain content only in mounted account/query-scoped screens on refocus/read failure; no persistent private-content cache or automatic resend. Group membership uncertainty remains fail-closed.
- **Stage:** Local implementation,505 Node and236 actual-React boundary checks plus multi-image IndexedDB full reload, guarded isolated SQL and independent function readback, type/lint and iOS/Web exports pass. Isolated actual UI393/320 layouts are checked; native/two-account acceptance is still separate. TestFlight1.0.0(8) is delivered and Apple-valid in the existing internal scope.005 plus `202611170001_post_media_edits.sql` and `202611170002_direct_message_actions.sql` were exactly approved, then atomically activated in Dev at UTC2026-11-19T11:13:36.75699Z after owner-confirmed8 installation. Independent24-function/body/security/grant, private-table/view, counts and authenticated/anonymous read checks pass; no genuine content or signed-link action. Phone acceptance remains pending. [Activation](evidence/consolidated-activation-20261119.json). [Delivery](evidence/consolidated-delivery-20261118.json). [Evidence](evidence/consolidated-refinement-20261117.json).

## D-081 — Recoverable Ordinary-Post Management

- **Owner-approved scope:** Ordinary posts can be public or only visible to their author. Archive and Delete remove them from public areas and place them in the author's Archive or Recycle Bin; both retain content and interactions and can be restored. No automatic emptying or permanent deletion. Restore always starts **only me**, with a separate explicit action to publish again. Events retain public publication and existing group behavior.
- **Flow / recovery:** Creation has a compact visibility selector. The owner's “…” opens a bottom sheet over Detail so a cancelled action preserves reading position. Profile → Published → Manage groups My Posts, Archive and Recycle Bin. Confirm visibility changes, archive, delete and restore; Cancel preserves the current state. Send state changes once with an expected revision. If the reply is lost, reconcile only the exact resulting state/revision; otherwise lock further changes until an explicit read-only check. Preserve private draft choices and uncertain publication references across reloads. Private posts retain linked profiles without sending @ alerts; visibility/restore does not backfill alerts or refresh original publication time.
- **Security:** A private owner-state table and active-owner interfaces reuse nonpublic publication status, so published-only search, comments, statistics and recipient alerts exclude private/archive/trash content. Deferred guards prevent old/direct clients bypassing this state; authors cannot restore hidden/removed moderation states. Existing events and administrative restrictions remain outside owner recovery. No raw client table access, physical content deletion or historical backfill.
- **Staged activation:** Exact owner-approved `202611160004_post_media_access.sql` committed in SeaXX Dev at UTC2026-11-18T01:15:15.493103Z (Nov17 local). Old data/security and the public bucket row are preserved; independent exact-body/security/grant/policy/count checks pass. Do not replay004. It prepares signed-image reads while keeping old public links working; exact005 approval was received on2026-11-18 with a compatible-installation condition, satisfied by owner confirmation of8 on19th. The client requests120-second links; issued links may work until expiry and obtained copies cannot be recalled, with no server-enforced TTL cap. No genuine signing/upload/content operation was performed. Compatible1.0.0(8) is delivered to existing TestFlight;005 committed with the D-082 media/message migrations after owner-confirmed8 installation at UTC2026-11-19T11:13:36.75699Z. Old content/files/Auth rows and unaffected security were preserved; independent exact-body/grant/policy/count/read-role checks passed. No historical owner rows were backfilled, no real content or signing was tested. [Activation](evidence/consolidated-activation-20261119.json). Evidence: [owner management](evidence/owned-posts-20261116.json).

## D-080 — Typed Post Mentions and Paired In-App Alerts

- **Flow:** Continuing phone-feedback D, typing @ in post/event body writing or owned editing opens up to8 current public-user candidates, with the caller's mutual follows first. Search by name/account number; exclude self, inactive/private users, trusted samples and either-direction direct blocks. Only an explicit choice binds the UUID; unselected names stay plain text. Preserve caret/suffix, blue profile links, explicit drafts and failure/uncertain-result safeguards. A compact keyboard-adjacent list keeps writing reachable; no new primary destination.
- **Delivery / privacy:** New versioned publish/edit calls atomically save publication/text and recipient notices. First publication notifies valid current selections; editing only adds newly introduced recipients, never historical backfill. One record per post/recipient, no name/body snapshot; remove/hide/private/block states hide notices on read. Re-adding retains the original notice/time. The recipient alone reads currently visible alerts through Comments & @; existing anonymous like/save/follow summaries stay anonymous. Private records have no direct client access and cascade only on physical post/account deletion; no automatic cleanup promise, push, contact import, chat/comment mentions or broader relationship roster.
- **Compatibility / stage:** Local client/synthetic checks pass. Owner-approved `202611160003_post_mentions.sql` committed in SeaXX Dev at UTC2026-11-17T03:30:15.185377Z (local16th); old data/security/function preservation and independent exact-body/grant/read-only checks pass, with0 delivery records. Do not replay the applied migration. Old clients/APIs retain non-notifying behavior; missing service preserves the legacy picker, and new notification-bound drafts cannot silently downgrade publication. No genuine publication/notification; compatible1.0.0(7) is delivered, native/two-account acceptance remains pending; D-081 defines ordinary-post visibility and recovery.

## D-079 — Independent Generated-Cover Copy

- **Authority:** Owner phone-feedback D: the words on a text cover may differ from the post title/body. Follow the owner’s three reference screens: full-height cover writing → cover/style selection → title/body publishing. Each step shows only its own task, with retained state on step/system Back; the last page keeps Draft at the top and Publish at the bottom. Copy may be blank to retain title/body fallback. Auto/four styles remain; photo entry still opens image editing then the final form. Reopening a text cover uses the same separate steps.
- **Persistence:** Up to80 Unicode characters, validated without silently truncating saved copy. Explicit drafts preserve unfinished copy; old drafts/posts remain readable. Home, Detail, Search, Profile, Person and chat cards share the saved copy while retaining the actual title/body. Owned edits may change/clear copy atomically with text/tags. Cover copy is plain display text, not an extra source of tags, mentions or search terms.
- **Boundary / stage:** The three-step client is locally verified; exact owner-approved `202611160002_post_cover_text.sql` is active in SeaXX Dev (UTC2026-11-17T02:38:30.494743Z, local16th) with preservation/independent metadata/grant and read-role checks. It adds a nullable field under existing post policies, authenticated capability and an active-owner/draft-or-published atomic edit wrapper; no old data backfill, privilege/RLS changes or old-function replacement. Missing service blocks only independent-copy submission and preserves input/drafts. Genuine publication and package/phone acceptance remain separate; do not replay the applied migration. D-080 separately defines typed-@ alerts; D-081 defines ordinary-post visibility and recovery.

## D-078 — Full-Page Search and Useful Post Filters

- **Authority / UI:** 2026-11-16 phone-feedback C and the owner's instruction to continue. Search is a pushed full-height page. Posts reuse Home's independent two-column cards; All shows posts only, with separate People and Events tabs. People/events have separated rows. Preserve keyword/scope/applied options on detail return, account-isolated memory history/confirmed clearing and independent topics.
- **Initial filters:** Posts offers relevance/latest, all/24h/7d/30d/180d and all/image/text. These are the current supported choices, not a permanent post-type taxonomy. As supported post types evolve, update their filter choices, server conditions and compatibility rules together; do not add speculative controls now. Apply confirms draft choices; Cancel retains active options, Clear retains sorting and a new keyword resets options. Server filtering precedes the30-result cap; label capped responses, not an invented total. No unsupported popularity/seen/friend/location/video/live controls.
- **Service boundary:** Owner-approved and activated in SeaXX Dev on2026-11-16, `202611160001_search_filters.sql` adds only version and public-post-search invoker-rights read functions. Existing search/RLS/grants/data stay intact; current public active-author/published/non-future post checks and existing policies apply. No new tables/history collection or ranking change outside Posts search. Missing capability preserves ordinary search; failures are retryable without dropping filters. Omit unavailable canonical post previews rather than fabricate covers from stale projections.
- **Stage:** Local verification and exact Dev activation/read-only preservation checks pass; new package and physical-phone acceptance remain separate. Other search semantics remain open.

## D-077 — Local Region Bar and City Page

- **Authority:** 2026-11-16; the owner chooses the second design, a region information bar, because the surface can evolve with real needs. Only Local shows the location icon/current city on the left and a ≥44pt Choose/Change Region action on the right, below the existing Home tabs.
- **Flow:** The action opens a separate full-height `/select-city` page with one return bar, searchable canonical city rows and the current selection. Initial Local entry without a city opens this page; cancelling retains the previous city or leaves the explicit Choose action. Picking a city returns directly and uses the existing region query/feed reset. Keep publishing's compact city insertion picker distinct.
- **Boundary:** Region state is memory-only within the account-keyed workspace; account changes reset it. No GPS/IP, new city coverage, data/permission/ranking changes or speculative filters. Future additions to the bar need a selected use case. New package and physical-phone acceptance remain separate.

## D-076 — Full-Page Email Authentication Refinement

- **Authority:** 2026-11-16 owner phone trial, checklist A. Sign-in/Sign-up becomes a full-height pushed page, not an iOS sheet or inset card; retain SeaXX white/blue identity, existing email flow and optional avatar choices.
- **Input / feedback:** Email/name and password gain explicit ≥48pt clear controls, disabled during submission; passwords remain masked by default with independent visibility and no trimming/logging. iOS email/password request the ASCII keyboard; Android retains compatible keyboard hints rather than promising control over a user's keyboard language. Auth codes map to Chinese, with a generic non-sensitive fallback.
- **Completion:** Keep account-keyed publishing isolation. A sign-in route remounted by a confirmed account change must exit once from session state, retaining optional avatar setup; do not paint another login form during bootstrap/confirmed-session handoff. Ignore old unmounted submissions and preserve single-flight/input recovery.
- **Boundary:** Local implementation/testing only; no real signup/login/email, cloud policy, migration or delivery operation. Phone/WeChat providers, account closure/retention and operator permissions require separate design/authority; no inactive login buttons or privileged client credentials. Supersedes D-072's login-card presentation only.

## D-075 — Light Hybrid Home Recommendations

- **Authority / stage:** 2026-11-12; owner approves the rules-first improvement, then explicitly approves the exact two-function Dev migration/read-only checks. Guarded activation at UTC `2026-11-13T04:02:13.913265Z` and independent body/grant/data readback pass; no content/interaction/counting write. New package/phone acceptance remain separate. No permanent optimal weights or learned model is selected.
- **Direction:** Relevant, useful, recent content with room for unfamiliar authors, not maximum attention/controversy. Only Recommended changes; Following stays chronological, Local/search/topic order and card geometry remain. Settings offers optional up-to-five active topics and Latest mode, saved only on the current device per account/guest; no forced questionnaire or inferred interest history.
- **Mechanism:** Retrieve recent, explicit-topic, own-follow and one-per-author candidates (at most360); score topic relevance, type-sensitive freshness, capped distinct-actor feedback proxies and a small own-follow boost. Diversify authors/topics; every sixth slot may explore an eligible recent low-feedback post. Initial coefficients/limits are reversible heuristics in `DISCOVERY_AND_COMMERCIALIZATION.md`, not borrowed secret weights or proof of usefulness.
- **Boundaries:** Published/current public-author visibility, personal hides, trusted seed/marked-QA exclusions and unexpired events govern Recommended. No sample filler. Likes/saves/visible comments take one strongest action per non-author active eligible actor/post; no personal saved-list profiling or identities returned. Raw views, reports, follower counts, private chat and new behavioral collection are not ranking inputs. No automatic penalty, verification claim, AI/ads or paid boost.
- **Interface / safety:** New read-only version/ordered-ID functions only; server-derived actor, max5 topic IDs/max30 results. No tables, raw grants/RLS or existing data/functions change. Missing RPC or local-preference read failure uses existing chronological flow; real network/permission/malformed errors remain failures, not invented success. Latest bypasses ranking; old clients remain unchanged. Dev activation is complete, never replay; client1.0.0(7) delivered, native acceptance pending. See `QA_DISCOVERY.md` and `evidence/recommendations-20261112.json`.
- **Supersedes:** D-073's unchanged Recommended ordering only; its authoring suggestions, topic/view contracts, privacy and separate commercial decisions remain intact.

## D-074 — Lean Maintenance and Current-Truth Documentation

- **Authority:** 2026-11-10; owner requests simple solutions, removal of confirmed-unused material and in-place replacement of obsolete guidance.
- **Rule:** Add only what the current need requires. Check references/tests before removing local code or assets; keep current specifications concise and authoritative rather than appending correction histories.
- **Retention:** Preserve only significant decisions, release baselines, migration/security approvals and essential evidence. No routine permanent narrative for every experiment or cosmetic fix. Synced sources, immutable archives, applied migrations, user data and safety/recovery controls are not disposable clutter.

## D-073 — Rule-Based Tag Discovery and Qualified View Metrics

- **Date / authority:** 2026-11-10; owner selects tag recommendations, real topic activity and post views as the next Phase 2 slice, then explicitly approves self-defined rules with a path to semantic models and future commercialization. Subsequently approves the exact Dev migration and minimal automatic collection/retention contract below; no AI provider/account, paid services, advertising or release approval.
- **Tags:** Optional expandable suggestions below new Post/Event writing and owned editing; active catalog labels, normalized exact matches and curated ecommerce aliases, title-weighted with deterministic ties, at most five suggestions. No match means no fabricated suggestion. Do not infer recruitment/collaboration intent, reuse inactive retained labels, rewrite classification or call rules AI. Hashtag typing offers bounded active-prefix lookup; only the prefix leaves the device. Explicit selection inserts/replaces at the cursor through existing reference/body guards and the five-tag limit. Account-local explicit drafts retain bounded parser hints for selected spaced labels; hints do not restore deleted tags or create metadata.
- **Discovery:** Search entry gains a compact rolling-seven-day list. Proposed/tested v1 order: distinct authors, distinct posts, last publication, then label; display actual discussion/author counts, not an opaque score. Topic pages retain newest-first posts plus a visible-content summary. Count posts/authors once across case-equivalent labels. Exclude inactive tags, unpublished/future posts, inactive/private authors, trusted seed markers and operator-marked QA. Unmarked QA needs an approved exclusion manifest before broader rollout; none is silently inferred from names or rewritten.
- **Views:** Proposed/tested v1: authenticated active non-author detail reading, not feed impressions or unique people. Public readers get only an aggregate for currently eligible public content. Client focus/foreground dwell plus server opaque tickets require at least three seconds; tickets expire after ten minutes and serialize rolling24-hour actor/post deduplication. No guest fingerprint, IP/device identifier, chat body, saver roster or old-view backfill. No optimistic increment or automatic retry after ambiguous confirmation. Basic integrity checks are not proof of human attention or complete fraud prevention.
- **Data / approved Dev activation:** `202611100002_discovery_metrics.sql`: private last-count/dwell state, post totals and an operator-only exclusion registry; no client direct table access, actor-derived write RPCs and public aggregate RPCs only. Existing records/functions/RLS/grants remain. Approved dedup expiry30 days with bounded lazy cleanup is **not guaranteed physical erasure at30 days**; hard-retention operations and other environments need separate approval. Public totals follow post existence/current visibility, not a viewer-history API. No existing exclusions/totals backfilled.
- **Activation evidence:** Exact artifact committed in Dev at UTC `2026-11-11T02:30:41.428142Z` with old row/security fingerprint preservation. Independent read-only verification confirms six exact function bodies and execution/security settings, three private RLS tables/private sequence, unchanged old counts and zero new rows. No assistant view writes/QA marking, AI or package. Receipt `evidence/discovery-20261110.json`; native/genuine-use checks and unmarked-QA manifest remain pending. New-client ordinary eligible reading may now count under the approved contract.
- **Evolution:** Separate candidate generation, topic aggregation, view measurement, Home ranking and paid delivery. Home keeps its current order/layout. Future model candidates need an approved service/budget/request-consent boundary and truthful source labels. Ads remain separately labeled, never change natural counts or imply provider verification. Business model/prices, placements/frequency/charging and additional event collection are proposals, not implemented services.
- **Delivery authority:** Owner subsequently requests the current version. Package D-073 as1.0.0(6) using the existing owner-only TestFlight application, preview environment and frozen signing; no audience, backend, credential or public-release changes. Track result in `evidence/discovery-delivery-20261110.json`, not a new product scope.
- **Supersedes / preserves:** Supersedes only D-054/D-055/D-056's deferred suggestions/heat exclusion for this selected slice. Hidden-topic compatibility, optional custom tags, native IME, draft/reference/uncertain-write protection, D-070 branding, v1 archive and build5 remain. Scope/evidence: `DISCOVERY_AND_COMMERCIALIZATION.md`, `QA_DISCOVERY.md`.

## D-072 — Calm Authentication and Explicit Experience States

- **Date / authority:** 2026-11-10; owner asks to remove the unattractive blue lower-card effect on Sign-in, add password visibility and prioritize loading/empty/failure polish across existing screens rather than new features.
- **Presentation:** Sign-in/Sign-up use a quiet white card, subtle neutral edge/shadow and a small brand accent, with no blue footer glow. A48pt password eye control starts masked, preserves the same controlled input/value, and is disabled while submitting; modes remount only the visibility control. Reuse on password-reset fields. No password logging/persistence or authentication-policy change.
- **Read states:** Shared static feed/list/detail skeletons announce loading while their shapes stay hidden from accessibility; inline refresh remains compact. Empty states are successful empty reads, not loading/error/missing capability. Read retries are44pt or larger, explicit and read-only. Public feed refresh failure retains the last snapshot; deliberate retry also preserves it. Focused reads stop waiting after20s and ignore late completion/old-account delivery; they do not abort or infer the outcome of a write.
- **Images:** Real post covers/detail previews and private-chat images share a neutral loading/failure placeholder and independent image retry. Never substitute invented title art for a failed uploaded image. Source changes reset image state; image retry does not open the enclosing post. Private images keep memory/no-cache retry and refresh authorized signed URLs; a null URL is failure, not endless loading. Existing full-size viewer keeps its safe-area/zoom/close behavior.
- **Writes:** Preserve single-flight and existing frozen request IDs/content. Busy primary actions use an explicit operation label and disabled/busy state; confirmed state remains the normal success feedback. Pink denotes definite form/read errors, pale yellow identifies unconfirmed send/publication results and points to read-only reconciliation, not automatic resending. Comments/likes retain D-062's quiet confirmed count/opacity behavior. Drafts/unsaved forms and confirmed upload reuse remain; this does not introduce durable cloud drafts, global write timeouts, idempotent post creation or transaction guarantees.
- **Verification / boundary:** Local source/component/transport regression and iOS JS export are separate from live phone acceptance. Review all existing route families, but never claim every page is bug-free from tests alone. No hosted mutations, real login/email/upload/send/delete, telemetry, permission changes, new dependency, native build/upload or public rollout is authorized by this finishing request. See `QA_EXPERIENCE_STATES.md`.
- **Authorized delivery follow-up:** Owner subsequently requests upload for review. Package D-071/D-072 as1.0.0(5), using the existing TestFlight app/profile, preview backend, frozen signing and owner-only audience. No new credentials/groups/invitations/public release or hosted-content changes. Build, upload, Apple availability and phone acceptance are distinct milestones.

## D-071 — Reference Fish Icon and Selectable Ocean Avatars

- **Date / status:** 2026-11-10; owner requests the supplied fish pattern instead of the simplified vector approximation, plus six randomly preselected/selectable default avatars and custom upload. Owner clarifies blue/yellow constrain the icon/interface, not avatar illustration palettes. Local implementation complete; separately approved Dev migration activated at `2026-11-10T23:06:51.142875Z`, read-only verification passed. Owner subsequently authorizes D-071/D-072 packaging/upload as1.0.0(5), now FINISHED; Apple availability and phone acceptance are separate milestones in the delivery receipt.
- **Artwork:** Use a screenshot-cleaned reference-based raster master retaining the loop/head/tail/folded ribbon design, without screenshot controls or baked launcher corners. Image-editing output is not asserted pixel-identical to a clean original. Six original repo-native ocean vectors (whale/ray/jelly/shell/turtle/nautilus) use independent muted palettes; functional UI colors remain D-070. The earlier SVG remains historical/Android monochrome fallback, not the install master.
- **Selection:** Randomly preselect once in Sign-up; never reroll on render/retry. After activation, store an allowlisted versioned `preset/<id>` marker in the existing avatar field. Avatar-aware new registrations use the chosen ID or server random fallback; legacy signup without that intent retains null. No existing profile/Auth/media backfill. Null legacy avatars use a stable UUID-derived local fallback; owned photographs take precedence and stay unchanged. Keep versioned IDs/artwork available.
- **Custom photos:** D-085 moves local preview to Sign-up and explicit Save to Edit Profile. Retain recoverable preview, confirmed-upload reuse and read-only reconciliation after failure. Auth receives only preset metadata and the compatibility flag for avatar assignment.
- **Permissions / compatibility:** Prepared `202611100001_avatar_presets.sql` extends only six validator markers, adds a restricted before-insert assignment trigger and public boolean capability. Existing owner-file validation, RLS/table/Storage grants, profile/company Save, account numbers, Auth trigger and data remain. Missing capability keeps legacy signup/photo/text editing working with honestly disabled preset controls. New markers need a preset-aware app; older clients may show a generic fallback and cannot edit a profile containing a new marker. Enable only in the owner trial with the new client; mixed-version public rollout needs a compatible schema/version plan.
- **Rationale:** Separate brand identity from personal expression and preserve authentication/storage boundaries. Supersedes D-070's simplified install/default-user-avatar treatment only, not its palette/name/functional icons/release scope.
- **Activation evidence:** Fresh-only transaction preserved existing public/Auth/Storage data fingerprints, existing functions (except the approved validator body), policies, triggers and table/sequence permissions. Read-back confirms19 profiles,5 stored photos,0 preset profiles, private bucket, exact validator and new trigger, restricted assignment helper and boolean-only client capability. No real registration/upload/profile Save or existing-avatar backfill. Receipt: `evidence/avatar-presets-20261110.json`.

## D-070 — SeaXX Name and Reference Based Brand Identity

- **Date / status:** 2026-11-10; explicit owner choice of SeaXX, supplied Blue Radiance/Blazing Yellow screenshots and ribbon-fish reference, with a simple overall interface.
- **Decision:** SeaXX is the public product name. Use screen approximations blue `#58C9D5` and yellow `#FEE813` sampled after embedded-profile conversion to sRGB; these are not claimed official Pantone conversions. White/neutral reading remains; same-hue dark links/functional strokes and dark-on-bright-button ink preserve contrast. Keep destructive/error red and existing behavior.
- **Identity:** Adapt the white ribbon/loop fish, leaf-tail and eye into a code-native vector master. Generate install/favicon/splash/adaptive assets and share the mark in Home/default avatars, without screenshot UI/margins/baked launcher corners. Preserve user photos and distinct functional icon shapes; do not replace every navigation/action with the fish. See `BRAND_GUIDE.md` and its Chinese counterpart.
- **Scope:** Local UI/assets/config/docs only; keep bundle ID `com.seaxx.app`, scheme, version/build3, EAS/project/backend and the immutable v1 snapshot. No database/content/account write, invitation, signing change, cloud build/upload or public-release action. A new installed launcher/splash requires a later authorized native package.
- **Authorized delivery follow-up (2026-11-10):** Owner subsequently requests packaging/upload to see the result. Reuse the existing TestFlight application, preview environment and frozen signing; increment only the iOS build to4 at version1.0.0. Keep the existing owner-only audience, no invitations/groups/public release or backend changes. Build/upload/Apple readiness and owner iPhone visual acceptance are separate milestones.
- **Supersedes / rationale:** Supersedes D-026's provisional naming/clownfish and prior cobalt/yellow visual choices, plus D-067's provisional listing-name clause only. Preserve D-069 input/tab-layout and all functionality/privacy. The owner's concrete references now govern branding instead of earlier exploration. Reference-based vector adaptation is not a claim of exact pixel copying or trademark clearance.

## D-069 — Native Typing Paint Ownership and Complete Tab Alignment

- **Date / status:** 2026-10-22; owner reports a doubled first character during Chinese Pinyin entry, requests further composer refinement and identifies that the ordinary tabs still do not align with the centered +. This is feedback on the updated UI, not a completed native acceptance result.
- **Typing:** The controlled native input alone paints while focused; show the existing inert hashtag/reference highlight mirror only after native editing ends. Preserve exact text, cursor/selection, IME, references, validation and draft behavior. Web retains live highlights and starts its input transparent even while empty. This supersedes D-055's live-blue-while-typing presentation on native only, prioritizing reliable composition over simultaneous overlapping painters; native reading/blurred editing retains blue tags and references. Applies to new creation and owned editing, without changing persisted content.
- **Navigation:** Center each complete icon/label group and the + using the same button layout, overriding the library's default top-aligned/padded vertical layout. Preserve routes, active states, accessibility, publish interception, bar height and existing OS gesture gutter. D-068's + correction alone did not resolve the owner's ordinary-tab alignment feedback.
- **Composer:** Replace D-068's full-width tinted media box with a compact thumbnail/add/action row; tighten the top bar/title spacing, use equal-width optional tools and a simple divided location row. Existing labels, entries, event facts and functionality remain; no new palette or content.
- **Evidence boundary:** Component checks model focus/Pinyin paint ownership, not UIKit/physical Chinese input rendering. Actual Web measures all five visual-group centers at393/320; new TestFlight phone typing/alignment acceptance remains pending. No backend/schema/account or broader distribution change.

## D-068 — Owner Trial: Navigation Alignment and Publishing Presentation

- **Date / status:** 2026-10-22; owner requested fixes after installing the first TestFlight build, with no added or removed publishing content. Broader color discussion remains deferred.
- **Decision:** Profile must meet the same bottom navigation boundary as the other tabs; remove its inherited page footer rather than changing the shared bar height. Center the global + in the full navigation control row, retaining the existing safe-area gutter. Replace the iOS system publishing action sheet with the same app-owned white/blue bottom panel used across platforms: Album, Camera, Text, Create Event, Drafts and Cancel; contextual media retains only Album/Camera and Cancel.
- **Presentation:** Keep the standalone white composer and existing fields/actions, improve its compact title/action bar, pale-blue media area, writing spacing and optional tools/location grouping. Event facts, text-cover choices, original labels, drafts, validation and publication behavior remain intact. Use existing blue, white and restrained yellow title accent, not a new global palette.
- **Interaction boundary:** iOS waits for the panel's actual dismissal before picker/navigation; Web still opens its file selector directly from a user gesture. Preserve cancellation, permission errors, single-flight locks, account disposal and uncertain-publication checking. Panel content scrolls on short displays and tool chips wrap on narrow ones. Automated/Web checks do not constitute renewed physical iPhone acceptance; no backend or distribution expansion is included.

## D-067 — iPhone TestFlight Distribution Identity

- **Date / status:** 2026-10-19; owner reports the individual Apple Developer membership is active and the SeaXX App Store Connect record was created with bundle identifier `com.seaxx.app`. These are owner-reported account actions, not an independent portal audit.
- **Decision:** Proceed with iPhone TestFlight preparation using that identifier and the existing Expo client. Align `app.json`; prepare the `testflight` EAS store/Release build profile under the mobile directory's build instructions. Keep app version `1.0.0`, initial build `1`; SeaXX remains the current listing label, not a permanent public-name decision. Preserve the prior local development installation/project and v1 snapshot.
- **Boundary:** After the owner's browser authorization, EAS CLI created/linked `@carashen/seaxx` (`380b3f4e-f0ee-4f4b-aea5-34369ef662a9`) and set its existing icon. The owner selected the existing SeaXX Dev backend for the first owner-only installation; its two public client variables were saved/read back in EAS `preview` without changing the database. EAS `preview` is a variable group, not evidence of a separate beta database or external-beta backend approval; ignored local credentials do not reach cloud builds. Block missing/example backend and non-public key configuration before building; do not change existing runtime fallback behavior. Owner-reported installation closes the first-install milestone only; runtime and feature acceptance remain separate.
- **Rationale / scope:** Establish a repeatable install route independent of LAN Metro and temporary Personal Team signing. Do not infer authorization for public App Store release, external invitations, cloud migrations, a new backend, paid Expo plans or data-policy changes. Supersedes earlier owner-only installation limitations for this explicitly requested TestFlight preparation, while retaining privacy and real-device acceptance boundaries.
- **Delivery evidence:** The owner configured EAS signing and an assigned APP_MANAGER submit key. Frozen-credentials store build `0d550c23-8656-4db1-a61e-450158e48c7c` finished; actual IPA metadata/embedded Release bundle/selected backend checks pass. Owner-provided ASC app ID `6824757123` pins the submit profile. EAS submission `c0c1792b-e130-4bc3-8729-5987934de404` completed. The owner's screenshots then show the build processing and a “本人试装” internal group with one build; on2026-10-19 the owner reports successful installation through TestFlight and plans to try the features. Record installation as owner-reported pass, not independent phone observation or a full functional pass. See `evidence/testflight-first-build-20261019.json`; earlier queued/empty-API snapshots remain historical. New bundle identity keeps a separate device sandbox; old login/local drafts do not automatically migrate. Broader distribution remains outside this first owner-only trial.

## D-066 — Owner Confirmed MVP v1 Baseline and Development Archive

- **Date / status:** 2026-10-15; owner confirmed recording the current product as its first MVP version and archiving development/design/progress/decisions for continuity.
- **Decision:** Freeze the present implemented scope as **MVP v1**, including D-065's removed inbox filters. Preserve a dated baseline, concise Chinese counterpart, project reading index and local source/document snapshot. Keep original records in place; later changes receive dated decision/changelog entries and a new version boundary.
- **Acceptance boundary:** This is owner acceptance of the first-version baseline, not a claim that every listed live/native test passed, an installable release or public-launch approval. Carry ordinary-use checks, explicitly deferred mutual-menu review and known recovery/privacy/operational limitations forward. Reproduced blockers remain v1 maintenance. Do not manufacture test evidence or reset historical statuses to passed.
- **Phase 2:** Record a proposed sequence of small-beta readiness, authentic participation/feedback and selected discovery/communication/media improvements. The roadmap is not approval to implement all candidates, select services/budgets, change policies, write cloud data or operate accounts/devices. Open Decisions remain unresolved.
- **Archive boundary:** Local file snapshot and integrity receipt only; exclude credentials, sessions, signing material, dependencies/build outputs, live database rows and uploaded Storage. Do not move/delete originals, replay migrations/seed cleanup, create a Git release or change the app version.
- **Supersedes / rationale:** Supersedes D-036 and the Completion Plan's requirement to wait for all normal-flow evidence before naming/archiving the first-version baseline only. Preserve their evidence/release safeguards. Older low-fidelity/demo and pending-activation entries remain historical, not the current delivery stage. A clear baseline makes future work resumable without rewriting the development history.

## D-065 — Swipeable Personal Conversation Controls

- **Date / status:** 2026-10-15; explicitly requested by owner, including two-step delete. Exact migration separately approved and activated in SeaXX Dev at `2026-10-16T00:25:20.183647Z` (October15 local). This bounded addition is an exception to the acceptance feature freeze, not a new messaging system.
- **Interaction:** Left swipe a Messages conversation to reveal blue Pin/Unpin and coral Delete. A full swipe never deletes or opens the chat. Keep one row open, provide More/long-press alternatives and minimum44pt controls. Pinned conversations precede others across Direct/Event Groups in a unified list with a stable30-item server cursor. Pinning is personal, not a badge visible to peers.
- **Owner refinement (2026-10-15):** Remove the All/Direct/Event Groups filter strip, including the legacy fallback. Always show all conversation types; keep interaction shortcuts, pinning, confirmed personal clearing and paging unchanged. This supersedes D-063's filter-menu direction, without a cloud/schema change.
- **Delete boundary:** Confirmation names the conversation and explains that it clears only this account's history through the selected latest message and removes the row. It is not recall, physical database/media erasure, blocking or group exit. Other participants retain their records. Newer messages, including those arriving while confirmation is open, reappear with only uncleared history/unread. No restore-old-history action is provided. Storage/backup/privileged-operator retention remains unresolved.
- **Integrity/privacy:** Server derives the actor, checks active membership and serializes with the existing direct pair/group send locks. A monotonic personal sequence watermark prevents an exact repeated request from clearing later messages. Confirm canonical matching receipts; uncertain outcomes lock conflicting actions and offer read-only checking, never automatic repeat deletion. Focus/account disposal and cached/history merges respect the watermark. Raw history RLS and existing RPCs filter the same cleared rows. No client direct preference write or anonymous reads; no original message, member, read-marker, block, report or media changes during activation.
- **Activation/evidence:** `202610150003_chat_inbox_controls.sql` adds the private preferences table, bounded actor-only interfaces/private row helper and own Realtime hint, narrows two history policies and updates six existing reader bodies without changing signatures/security/grants. Fresh-only exact-preimage/data/metadata preservation guard and local SQL checks pass. Hosted read-only verification retains17 profiles/3 direct threads/6 direct messages/2 group messages,0 preferences. No real pin/clear/send/member/Auth/device operation. Genuine native swipe/persistence acceptance remains separate; other environments require activation. Receipt: `evidence/chat-inbox-activation-20261015.json`.
- **Supersedes/rationale:** Resolves only personal inbox pinning and history suppression formerly deferred with deletion in D-037/D-043; not retention, global deletion, shared membership or delivery rules. Familiar reversible pinning and explicit personal clearing keep a growing inbox manageable.

## D-064 — Independent Editing and Anonymous Recent Interactions

- **Date / status:** 2026-10-15; owner-requested finishing. Anonymous scope explicitly confirmed; implementation/local permission tests pass; exact migration separately approved/activated in Dev with preservation and read-only checks.
- **Profile:** Edit opens a full-height secondary page with Back, title and top-right Save. Tapping the centered avatar expands photo and preset options. Grouped profile fields expand one at a time. Keep canonical owner-confirmed Save, optional photo/company/role/bio, failure-retained input, single-flight locks, account disposal and dirty Back/gesture/Web-close protection. Confirmed Save returns to Profile; Sign Out is in Settings. Company public opt-in uses a16pt title and60pt whole-row accessible switch, private by default/not verified employment. Published quantity is aligned beside its label; Saved uses an adjacent vector lock/accessibility privacy hint, no far-right caption.
- **Messages:** Likes and Saves / New Follows / Comments and Replies open30-row cursor-paged secondary details. Anonymous current post likes/saves and own comment likes group by target/last-interaction time; follows are one anonymous count/latest-time summary, not a roster. Exclude self-interactions and inactive actors. Comments include current visible comments on one's posts and addressed replies to one's comments; suppress private profile names. Content rows open the source post, not an exact-comment anchor.
- **Privacy / semantics:** These are current still-valid other-active-user interactions, not permanent event history or unread counts. Removals/moderation/unpublication disappear on subsequent reads; dates are not unread badges. No OS push, @ alerts, private comment-save notifications, liker/follower/saver identities, new primary destination/table/trigger/backfill/raw-table grant. Owner derives from Auth; missing/error is not zero/empty success.
- **Activation / acceptance:** Separately approved `202610150002_activity_inbox.sql` activated in Dev at `2026-10-15T23:16:20.936615Z`, adding two authenticated actor-derived read interfaces and one inaccessible helper only. Existing data/schema/grants are preserved; read-only checks pass (17 profiles/41 posts/4 DM messages). Other environments need separate activation. No real profile/interaction/Auth/device action included. Genuine mutual-follow chat-menu owner/device visual acceptance is explicitly pending; synthetic checks do not close it. Do not create/switch accounts or manufacture follows; later offer isolated preview or separately authorized two-account review.
- **Supersedes / rationale:** Replaces inline Profile editing and omission of these bounded anonymous interaction views in D-030/D-052/D-053/D-058/D-063 only. Preserve aggregate/private collection/chat boundaries and unresolved push/roster/retention policies. Make editing/readback clear without exposing identities.

## D-063 — Compact People Surfaces and Bounded Rich Direct Chat

- **Date / status:** 2026-10-15; owner-requested finishing, including explicit approval for private single-image messages and public-post cards, excluding event-group images/calls/files. Exact migration separately approved and activated in SeaXX Dev; genuine sends/uploads/native acceptance remain separate.
- **Identity:** Own and public profiles share a compact pale-blue identity/context area above a white content section. Keep four real social aggregates, separate name/account number and existing visibility boundaries; public Person shows only published content, never the owner's saved collection. Long public introductions can expand. Own Profile retains guarded inline editing and adds Settings with actual account/recovery/about/sign-out actions, not inactive notification/privacy controls. Editing locks Settings navigation; canonical Save and unsaved/cancellation/account protections remain.
- **Roles:** Offer optional common self-description choices (brand founder, cross-border seller, ecommerce operator, content/creator operations, growth/marketing, supply chain/logistics, product/design, service provider, freelancer, newcomer) plus free-form input using existing `role_title`; bio remains separately editable. Choices are reversible examples, not a permanent taxonomy or verified credentials. Remove only the literal “示例角色：” presentation prefix on these identity surfaces; do not rewrite seed records, fictional biographies/post disclosures or restricted cleanup manifests.
- **Discovery / inbox:** New-friend cards contain avatar, name, role and region; the entire consistent card opens Person, without uneven buttons or bios. Messages offers working All / Direct / Event Groups filters, uniform neutral conversation rows and real unread state, not fake activity notifications. Existing event membership/unread/security rules and five primary destinations stay unchanged.
- **Direct content:** Existing authenticated active members may send one selected/captured JPEG/PNG/WebP up to5 MiB or a public-post reference. Choose → preview/remove → explicit Send; image selection never uploads, removing never deletes album/cloud files, existing typed text remains for a separate send. Opening a chat remains read-only. Neither rich type requires mutual follows, and existing pair locking, blocks, rate limits and immutable retry receipts remain. Exact restricted app references use the existing message body/storage transport; inbox displays `[图片]` / `[分享帖子]`. Post cards fetch current published content from an active public author; unavailable content does not reveal a stored text copy. Full friend forwarding/contact shortcuts/partner SDKs remain pending under D-062.
- **Privacy / relationship context:** A private `direct-message-images` bucket allows active owner-prefixed immutable uploads and owner/member-only reads of files referenced by sent messages. Unsent candidates remain owner-only; no anonymous, client overwrite/delete or public post-media reuse. A sender-ownership/existing-file trigger rejects foreign paths. Client uses120-second signed reads and memory-only image caching, with full-image viewing/retry. Upload uncertainty reads/compares the same immutable candidate before deliberate retry; no automatic deletion/resend. Candidate cleanup, retention, moderation and push remain unresolved; not end-to-end encryption. A narrow actor-derived read returns only outgoing/incoming booleans for one active public peer, not raw incoming edges or a friend roster; mutual/other/unknown menu states never change eligibility.
- **Activation:** Only `202610150001_direct_chat_media.sql` was separately approved and atomically enabled at `2026-10-15T07:02:20.586985Z`. Preservation checks retain existing public/Auth/Storage data, old functions/grants/RLS/triggers/buckets. Receipt:17 profiles,41 posts,3 direct messages,0 new-bucket files. Read-only hosted role/capability checks pass; no genuine upload, message, follow, block/report, profile/Auth or device action. Account-number migration remains excluded. Other environments need their own activation.
- **Supersedes / rationale:** Extends D-037's text-only direct-chat slice and D-052's profile/Settings omission; preserves their safety/privacy model. Familiar compact identity and useful content exchange support relationship formation without copying unsupported calls, skins, groups, deletion or notification systems from screenshots.

## D-038 refinement — Home swipe navigation (2026-10-12)

- **Status:** Accepted by explicit owner request.
- **Decision:** Add left/right swipes to the existing Recommended → Following → Local Home feeds, retaining header taps. Move one adjacent view per gesture without wrapping; reuse existing authentication and manual-city gates, retaining the chosen city for the current Home session. A new view/city starts at the top; refresh does not reset scroll. Vertical intent, interrupted/multitouch and system-edge gestures do not switch feeds; dragged content must not accidentally activate its tap action.
- **Rationale:** Familiar mobile browsing without new sections, permissions, ranking or backend rules. Physical-device gesture acceptance remains separate from Web/component checks.

## D-001 — Product Positioning

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Position the product as a North American go-global information community and trusted resource platform. Focus the initial product on Chinese consumer brands and cross-border commerce teams.
- **Rationale:** The clearest unmet needs are durable knowledge and access to credible resources, not another general communication tool. A narrower audience supports stronger initial density.

## D-002 — Core Product Model

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Organize the product around `Information -> Discovery -> Resources -> Connection`. Link content, people, companies, and services where relevant.
- **Rationale:** Content provides context and trust; resources help users solve concrete problems. Keeping them connected is more valuable than either an isolated forum or an isolated directory.

## D-003 — Messaging

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Private messaging and group chat are not core MVP capabilities.
- **Rationale:** WeChat, LinkedIn, and email already handle private conversations and relationship management. The MVP should focus on discovery, retention, search, and resource evaluation.

## D-004 — Primary Device

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Treat the mobile app as the primary product experience. Evaluate a full desktop/web experience later.
- **Rationale:** Mobile better matches the target audience's likely browsing, lookup, and contribution behavior.

## D-005 — Main Navigation

- **Date:** 2026-10-01
- **Status:** Accepted for prototype
- **Decision:** Use five primary destinations: Home, Discover, Publish, Resources, and Profile.
- **Rationale:** These destinations separate passive discovery, intentional exploration, contribution, concrete resource needs, and personal assets.

## D-006 — Home Direction

- **Date:** 2026-10-01
- **Status:** Accepted for prototype
- **Decision:** Make Home primarily a recommended information feed. Do not duplicate bottom-navigation destinations as large shortcut blocks.
- **Supersedes:** The earlier shortcut-led Home concept.
- **Rationale:** Home should support passive discovery and return engagement. Discover, Resources, and search handle intentional tasks.

## D-007 — Discover Direction

- **Date:** 2026-10-01
- **Status:** Accepted for prototype
- **Decision:** Keep Discover as a structured exploration surface rather than a second generic feed.
- **Rationale:** Users need topic, category, platform, region, and search-driven exploration.

## D-008 — Search Scope

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Search is foundational and should eventually cover content, topics, providers, companies, people, and events.
- **Rationale:** Cross-entity search turns fragmented information and resources into one useful product system.

## D-009 — Resource Experience

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Resources must not be implemented as a context-free directory. Resource detail should connect service scope, customer fit, professional identity, related content, and external contact methods where available.
- **Rationale:** Users need evidence of relevance and credibility, not only contact listings.

## D-010 — Reference Products

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Reference 1Point3Acres for durable structured knowledge, Xiaohongshu for low-friction mobile discovery, and WeChat for private relationship handoff. Do not copy any product's interface wholesale.

## D-011 — Delivery Sequence

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Complete and validate a low-fidelity prototype before building the demo.
- **Rationale:** Layout, taxonomy, search grouping, and provider fields remain unresolved. Prototype validation should reduce implementation rework.

## D-012 — Home Feed Layout

- **Date:** 2026-10-01
- **Status:** Accepted for prototype
- **Decision:** Use a two-column masonry-style feed as the Home direction for the mobile prototype. Cards should remain readable and prioritize title, content type, topic, concise context, and useful identity signals.
- **Supersedes:** The pending comparison between a two-column masonry layout and a single-column dense-card layout.
- **Rationale:** The two-column direction better supports quick mobile scanning and lightweight discovery while keeping Home visually distinct from structured Discover and Resources results.

## D-013 — Low-Fidelity Prototype Baseline

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Accept the current low-fidelity prototype as the interaction baseline for implementation preparation. The baseline includes the five-destination mobile navigation, two-column Home feed, structured Discover landing, task-oriented Resources landing, context-aware search modes, content and resource detail, publishing entry, and Profile.
- **Scope:** Approval confirms the main information architecture and journeys. It does not resolve the remaining taxonomy, field, ranking, verification, business-model, success-metric, or technology-stack decisions listed below.
- **Rationale:** Product review found no material structural issue that should block the next phase. Freezing the baseline allows detailed visual specification, data modeling, and technical planning to proceed without treating unresolved details as permanent requirements.

## D-014 — Mobile Platform Rollout

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Prioritize iOS for the first Demo and initial product validation. Android remains a confirmed future target, so product specifications, data contracts, and technology evaluation must avoid unnecessary iOS-only assumptions that would prevent a later Android implementation.
- **Rationale:** An iOS-first delivery reduces the initial validation surface, while explicit Android intent prevents short-term implementation choices from creating avoidable platform lock-in.

## D-015 — Mobile Client Foundation

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Build the mobile client with React Native, Expo, and TypeScript. Use Expo Router for application navigation and an Expo development build for native-capable development. Ship and validate iOS first while keeping shared application code and platform boundaries compatible with a later Android release.
- **Native escape hatch:** Use Swift through an Expo native module or an isolated iOS adapter only when an approved feature cannot be implemented adequately with the shared React Native layer. Do not create parallel SwiftUI screens by default.
- **Rationale:** The product owner is strongest in React and has enough Swift familiarity to support targeted native work. Expo provides a React Native framework for iOS and Android, file-based navigation, development builds with native libraries and configuration, and a Swift/Kotlin module API. This combination supports rapid iOS validation without discarding the future Android path.
- **Reference:** See `docs/architecture/ADR-001-mobile-client.md`.

## D-016 — MVP Backend and Search Foundation

- **Date:** 2026-10-01
- **Status:** Accepted
- **Decision:** Use Supabase as the managed MVP backend, with hosted PostgreSQL as the system of record, Supabase Auth for authentication, Supabase Storage for user-managed media, Row Level Security for client-facing authorization, and checked-in SQL migrations for schema changes. Use PGroonga inside PostgreSQL for initial Chinese/English full-text search across a derived cross-entity search index.
- **Server boundary:** Allow the mobile client to use the generated Data API only through explicitly granted tables, views, and functions protected by RLS. Keep secrets and service-role access out of the app. Use Edge Functions or another trusted server boundary only for privileged workflows, third-party webhooks, or operations that cannot safely run through client-scoped database access.
- **Search boundary:** PostgreSQL remains the source of truth. The cross-entity search index is derived and replaceable. Reassess a dedicated external search service only when corpus size, relevance tuning, typo tolerance, analytics, or operational evidence exceeds the PostgreSQL/PGroonga approach.
- **Rationale:** The product's core entities and relationships fit a relational model. Supabase has a documented Expo integration, combines Postgres, Auth, Storage, and RLS, and supports PGroonga for Chinese and other non-alphabetic full-text search. This reduces MVP operational work while preserving SQL portability and a future migration path.
- **Not selected:** Firestore is not the primary database because its document-oriented model would require more denormalization and application-managed consistency for the approved relationship model. A custom AWS backend is deferred because it adds infrastructure work before product validation.
- **Reference:** See `docs/architecture/ADR-002-backend-platform.md`.

## D-017 — Publishing Identity and Content Classification

- **Date:** 2026-10-01
- **Status:** Accepted for MVP
- **Decision:** MVP publishing requires an authenticated account and an attributable profile; anonymous publishing is not supported. Every post has exactly one content type and one primary topic. Optional controlled tags add platform, region, industry, channel, and business-function context.
- **Rationale:** Attributed publishing supports the approved trust model and reduces moderation ambiguity. Separating content type, primary topic, and optional metadata preserves search value without recreating a complex forum hierarchy.

## D-018 — Company, Provider, and Resource Representation

- **Date:** 2026-10-01
- **Status:** Accepted for MVP
- **Decision:** Company and provider identity share one canonical `Organization` model. An organization may have multiple roles; provider-specific service and customer-fit fields live in an optional provider profile. `Resources` is a product surface and derived directory, not a second canonical entity that duplicates organizations, people, tools, or events.
- **Rationale:** A company may appear as an author affiliation, brand, provider, partner, or referenced organization. One identity with role-specific extensions preserves relationships and avoids disconnected directory records.

## D-019 — Canonical Event Representation

- **Date:** 2026-10-01
- **Status:** Accepted for MVP
- **Decision:** Store event facts once in a canonical `Event` model. An Event-type post references the canonical event and provides the editorial or community presentation; Resources and search read the same event record rather than creating another copy.
- **Rationale:** Event time, location, organizer, and registration data change independently from post copy. A canonical event prevents conflicting duplicates across content and resource surfaces.

## D-020 — Initial Resource Fields and Filters

- **Date:** 2026-10-01
- **Status:** Accepted for MVP
- **Decision:** Initial resource discovery uses category, region or service coverage, supported platform/channel, industry fit, intended customer, and language as structured dimensions. Resource detail may show service scope, customer fit, related people, related public content, external contact methods, information source, and last-updated time. Ratings, verification badges, endorsement labels, and safety claims remain excluded.
- **Rationale:** These dimensions help users judge practical fit while remaining factual and supportable. They avoid premature reputation mechanisms that have no approved process or evidence model.
- **Reference:** See `docs/DATA_MODEL.md` and `docs/TAXONOMY_AND_FIELDS.md`.

## D-021 — MVP Visual Foundation

- **Date:** 2026-10-02
- **Status:** Accepted for MVP
- **Decision:** D-085 extends the original light palette with system-controlled dark colors.
- **Interaction boundary:** Visual styling must preserve the approved two-column Home, structured Discover, task-oriented Resources, contextual search, and accessible mobile tap targets. Decorative treatment must not replace useful content metadata or imply provider endorsement.
- **Rationale:** Distinct surface, text and action colors keep contrast legible in each appearance.

## D-022 — Home Search Prominence

- **Date:** 2026-10-02
- **Status:** Accepted for MVP
- **Decision:** Home remains content-first. Global search must be reachable from Home but should use a compact header action rather than a dominant full-width field above the feed. Content filters and recommended content appear before any expanded problem-solving or search prompt. Discover and Resources retain prominent search fields because intentional exploration and task-oriented resource finding are their primary jobs.
- **Rationale:** A dominant Home search field makes the landing experience feel like a utility page and delays the immediate content value that should drive passive discovery and return engagement. Different visual prominence reinforces the distinct responsibilities of Home, Discover, and Resources while preserving one shared search system.

## D-023 — Consolidate Content Discovery and Promote Search

- **Date:** 2026-10-03
- **Status:** Accepted for MVP
- **Decision:** Make Home the only primary post-discovery feed and replace the Discover tab with a dedicated global Search tab. The five primary destinations are Home, Search, Publish, Resources, and Profile. Retain the existing Discover route outside primary navigation so it can be reconsidered when a genuinely distinct future function is approved.
- **Supersedes:** The Discover destination in D-005 and D-007, the structured Discover portion of D-013, the Discover interaction boundary in D-021, and the Discover-specific search emphasis in D-022.
- **Rationale:** With the current content volume and implementation, Home and Discover present substantially overlapping posts. Consolidation reduces navigation ambiguity, gives all post browsing one predictable home, and promotes cross-entity search as a clearly distinct intentional task without removing future product flexibility.

## D-024 — Task Guides Replace Search in Primary Navigation

- **Date:** 2026-10-03
- **Status:** Accepted for MVP
- **Decision:** Keep Home as the only primary post feed, remove Search from bottom navigation, and use the second destination for task-based Guides. The five destinations are Home, Guides, Publish, Resources, and Profile. Global Search remains a shared route reached through compact header actions and contextual resource search. Initial Guide cards may open Search with a task-specific query.
- **Supersedes:** The Search bottom-navigation destination in D-023 while preserving D-023's consolidation of post discovery into Home.
- **Rationale:** Search is fast enough to reach from a consistent header action and does not need a persistent navigation slot. Guides provide a distinct user value by connecting practical content and resources around recognizable jobs such as fulfillment setup, sales tax, retail entry, and localization, while remaining lightweight and reversible for MVP validation.

## D-025 — Social Community Reset

- **Date:** 2026-10-03
- **Status:** Accepted
- **Decision:** Reposition SeaXX as a social community for ecommerce professionals. The primary product loop is `People -> Conversation -> Relationship -> Opportunity`. Use Home, Community, Publish, Messages, and Profile as the five primary destinations; keep Search in compact header actions. Remove Guides and Resources from primary navigation. Treat needs, collaboration opportunities, experience, and resource offers as flexible community posts rather than separate official sections. Make direct chat, event chat, and user-created events core MVP capabilities.
- **Publishing boundary:** Do not require users to choose among many content boards before writing. The default composer supports an open post; topic and tags are optional interface-level enhancements. Events retain a dedicated mode because time, format, and location are factual fields.
- **Operations boundary:** The founding team seeds and operates the community as industry participants, but the product does not depend on ongoing official teaching-content or provider-directory maintenance.
- **Visual direction:** Replace jade green with a vivid pool/cobalt blue identity, supported by white space, coral, and sunny yellow. Use `XX` as the default-avatar mark and allow an original blue sea-going fish character in brand moments.
- **Supersedes:** D-001, D-002, D-003, D-005, D-007, D-009, D-013, D-017, D-018, D-020, D-021, D-023, and D-024 where they prioritize official resource discovery, external conversation handoff, mandatory content classification, Guides, or Resources as primary product surfaces. D-004, D-006, D-008, D-010, D-012, D-014, D-015, D-016, D-019, and D-022 remain applicable where they do not conflict with this decision.
- **Rationale:** The founding team's strongest advantage is access to a real industry network and first-hand conversation, not the capacity to maintain a large official resource and teaching system. A simple social model creates a clearer reason to return and lets useful knowledge, needs, resources, and events emerge from member participation.

## D-026 — Interim Brand Architecture and Direct Copy

- **Date:** 2026-10-03
- **Status:** Accepted for prototype
- **Decision:** Keep the public product name open. SeaXX is the company/operator name and appears only as a restrained `by SeaXX` signature. Use an original blue clownfish-inspired character as the temporary product logo and default user avatar. Use `momo` as the neutral fallback display name. Reserve `XX` for possible company or brand-character use instead of placing it in every default avatar.
- **Visual boundary:** Increase the reasonable use of blue across backgrounds, default avatars, key cards, primary actions, selected states, and navigation while retaining white space and readable contrast.
- **Copy boundary:** Use short, direct interface language. Remove nonessential onboarding-style explanations from Home, Publish, Messages, and Post Detail. Keep only guidance required for completion or safety.
- **Supersedes:** The default-avatar and brand-name assumptions in D-025 and related design documentation.
- **Rationale:** The company name is known but the product name is not. Separating the two avoids prematurely locking the public brand, while a distinctive fish avatar gives the prototype a recognizable visual system without assigning the same `XX` mark to every member.

The nickname clause of D-026 is superseded by D-049; its fish avatar and open product-name boundaries remain.

## D-027 — One Primary Entry per Global Action

- **Date:** 2026-10-03
- **Status:** Accepted for prototype
- **Decision:** Except for compact Search access, give each global action one obvious primary entry. Publish is owned by the center navigation action, the conversation inbox by Messages, and account management by Profile. Remove generic Home and Community cards that merely reopen Publish, and avoid decorative section actions that appear interactive without a distinct destination or behavior.
- **Contextual-action boundary:** Keep actions beside the object they affect, including commenting on a post, messaging a specific person, opening a specific event, editing owned content, or signing in when an attempted action requires an account.
- **Rationale:** Repeating the same generic destination across multiple screens increases visual noise and weakens the meaning of the five primary destinations. Search is different because it is a cross-entity discovery tool whose value depends on being reachable from multiple browsing contexts.

## D-028 — Playful Editorial Visual Language

- **Date:** 2026-10-03
- **Status:** Accepted for prototype
- **Decision:** Evolve the light-first pool-blue system into a younger, more artistic editorial style. Use rounded display typography, paper-like content tints, small cobalt/coral/yellow/lavender geometric marks, subtly irregular accent strokes, and restrained card tilts across shared surfaces. Keep the blue fish character playful and recognizable with small color details.
- **Usability boundary:** Decoration must stay behind information, must not introduce new entry points, and must not reduce contrast, scanning, safe-area behavior, or touch-target clarity. Navigation and task flows remain conventional.
- **Rationale:** The social-community direction needs more personality than a standard professional utility interface. A controlled editorial layer creates warmth and memorability while preserving the simple structure already validated.

## D-029 — Mobile Social Post Detail

- **Date:** 2026-10-03
- **Status:** Accepted for prototype
- **Decision:** Redesign Post Detail as a dedicated mobile social-reading surface. Replace the large system page banner and oversized body card with a compact return bar, author-first context, continuous title/body reading, an immediate save/comment row, an avatar-led comment stream, and a bottom-anchored comment composer.
- **Visual boundary:** Keep Post Detail quieter and more premium than discovery surfaces. Use strong typography, precise spacing, thin dividers, white space, and restrained pool-blue accents; avoid large decorative background shapes around long-form text.
- **Interaction boundary:** Only implemented or context-required actions appear. Editing remains owner-only, saving remains account-aware, and commenting remains anchored to the current post. Do not add decorative like/share/reply controls before their behavior is defined.
- **Rationale:** A mobile social post should optimize reading and participation rather than inherit a generic page header and stacked marketing-card layout. The dedicated structure makes better use of phone height and creates a smoother transition from content into discussion.

## D-030 — Mobile Surface Standard

- **Date:** 2026-10-04
- **Status:** Accepted for prototype
- **Decision:** Apply one consistent mobile structure across every implemented screen. Primary tabs retain safe-area scrolling and the persistent bottom navigation. The bottom bar participates in normal layout, matches the page canvas, and avoids a decorative top border, upward shadow, or duplicate page-bottom reservation. Secondary routes own a single compact top bar instead of combining a native header with a custom banner. Search and conversation/post composers keep their controls fixed while results or messages scroll independently. Input screens use keyboard avoidance, and controls without implemented behavior are omitted.
- **Responsive boundary:** Keep the two-column Home feed at standard phone widths and fall back to one column below 360 points. At the same narrow width, remove nonessential header copy and stack shortcut cards when needed. Preserve at least 44-point navigation and primary-action targets.
- **Visual boundary:** Discovery surfaces may carry the playful editorial layer; reading, chat, form, and detail surfaces remain calmer so color does not compete with task completion.
- **Home refresh refinement (2026-10-11):** Reuse the 44-point fish mark as an accessible refresh action and support native pull-to-refresh, without another header control or row. Explicit refresh retains the current Home snapshot and selected view/city while loading; failure keeps that snapshot with a retry message. Suppress duplicate concurrent reads and delivery after focus/query/account disposal. Initial loads and view changes retain their existing loading behavior; no background polling or durable cache. Native gesture acceptance remains separate from Web/controller checks.
- **Bottom-spacing refinement (2026-10-08):** Use one bottom-spacing owner for tabs, Post Detail and Chat. As a reversible iOS layout adjustment, reduce only insets above 20 points by at most 12 points (34 → 22); retain smaller insets and complete Android/Web insets. Use 52-point native tab and 56-point post control rows with at least 44-point touch targets. iOS composers remove their extra bottom gutter while the keyboard is visible. This is a compact-layout implementation, not proof of physical-device gesture/keyboard clearance; refreshed phone acceptance remains required.
- **Post-only refinement (2026-10-09):** Follow-up phone screenshots show remaining bottom whitespace and a top-biased placeholder. Post Detail now uses a 52-point row with symmetric 4-point vertical padding and a post-specific iOS gutter: reduce only insets above 12 points by at most 22 (34 → 12), keeping nonzero/small insets and the keyboard rule. Tabs/Chat retain their previously accepted spacing and Android/Web retain OS insets. Empty comment input is 44 points high with a 20-point line and symmetric 12-point text padding; populated input retains multiline behavior and its 100-point cap. This supersedes only the earlier Post Detail measurements; phone gesture/keyboard acceptance is still required.
- **Navigation-icon refinement (2026-10-08):** Home, Community, Messages and Profile use distinct house, people, chat-bubble and person outlines in identical 24-point glyph/32×28-point frames. Selection changes color only, without circular backplates, rotation or filled/circled variants. Web uses local vector outlines rather than text-symbol fallbacks; native uses the existing symbol module with platform names. Keep the center Publish as a separate, upright blue rounded-square plus without its decorative badge/shadow. Navigation, touch targets and bottom spacing are unchanged; native optical alignment requires phone review.
- **Editing safeguard (2026-10-05):** Owned-post editing asks before leaving with unsaved text or taxonomy changes, prioritizes Continue Editing, and blocks leaving during a pending save. This is an in-session safeguard, not automatic draft storage or recovery after closing the app.
- **Profile safeguard (2026-10-06):** Inline profile edits use a separate in-memory form, not the displayed saved profile. Cancelling or signing out with changes asks before discarding them; switching tabs retains the form in the mounted account screen. Loading failures must not enable editing an empty replacement profile. Account changes reset private lists and form state. This does not add durable drafts or guarantee recovery after refresh/app termination.
- **Account correction (2026-10-09):** Profile Save displays fields returned by the matching-owner update, not a local echo. Sign Out inspects Auth's returned error before clearing a draft; failure preserves inputs, and pending Save/Sign Out are mutually guarded. This enforces the existing safeguard without changing session scope, recovery settings or profile-field scope; cloud/native acceptance remains separate.
- **Session initialization correction (2026-10-09):** A newer Auth event takes precedence over an in-flight persisted-session read. A late bootstrap cannot revive a signed-out/previous account; disposed listeners ignore completion. This enforces account isolation without changing credentials, session scope or cloud Auth configuration.
- **Existing bio completion (2026-10-09):** Expose the already approved optional public `profiles.bio` in Profile editing/readback separately from expertise. Reuse its 1,200-character database bound, trim only outer whitespace, support clearing, and include it in dirty detection and matching-owner Save confirmation. This is an existing-field completion, not a new identity policy, company model, visibility change or authorization to overwrite the owner's profile. Company association/photo upload remain outstanding; no schema or permission change is needed for bio.
- **Optional photo preparation (2026-10-09):** Complete the approved optional avatar with a local preview and explicit Profile Save, default-fish restoration and shared identity rendering. Use a separate private bucket, owner-prefixed immutable JPEG/PNG/WebP files up to 5 MiB, existing-object/owner validation and short-lived signed reads of the active public profile's current avatar. Draft/old files remain owner-only; do not delete after uncertain saves. This reversible implementation does not decide retention, moderation, metadata removal or company affiliation. Migration activation requires separate approval; real upload/visibility/native acceptance remains pending.
- **Photo activation (2026-10-09):** After separate action-time approval, applied `202610090001_profile_avatars.sql` to SeaXX Dev in an explicit transaction. Hosted bucket/policy/trigger/function-grant checks and the authenticated Web capability/selection entry pass. Avatar storage is empty, complete profile fingerprint and content/chat counts unchanged. No upload, profile Save, account/session change or public-release authorization; real photo/visibility/failure/native acceptance remains pending.
- **Credential-form safeguard (2026-10-09):** Validate email/registration nickname locally, preserve exact password input, synchronously suppress duplicate requests and lock conflicting form/mode/close actions during submission. Keep inputs on failure and ignore removed-form late responses. This enforces existing task safety, not a new sign-out scope, SMTP provider or recovery policy; cloud settings and actual authentication acceptance remain separate.
- **Publishing safeguard (2026-10-06):** Post and Event modes keep separate account-scoped in-memory inputs, including media and optional metadata. Mode/tab switching does not overwrite them; only confirmed successful publication clears the submitted mode. Failed validation/submission and taxonomy retries retain inputs. Lock form changes during submission, guard against duplicate requests, and ask before navigation that would remove the composer. This is not persistent/cloud draft storage; refresh, app termination, and account changes may clear it.
- **Optional-title correction (2026-10-11):** If no title is supplied and the first body line is shorter than four code points, derive the title from subsequent body text with collapsed whitespace, bounded to the existing 160-code-point limit. Keep a usable first line or explicit title unchanged, and preserve body line breaks. The cover preview uses the same derivation; existing text validation/storage bounds remain in place. No AI, schema change or new required field.
- **Composer visual refinement (2026-10-06):** Keep publishing quieter than discovery: white canvas, borderless writing inputs, underline mode tabs, compact square media preview, neutral event fields, and one fixed top-bar Publish action. Remove oversized decorative form chrome; preserve the current validation, account-scoped input retention, and media behavior.
- **Uncertain publication correction (2026-10-09):** Never delete uploaded media or candidate rows merely because a publication request failed: the server may have committed before its response was lost. After a final publication error, read the exact owned post (and matching owned Event for activity posts). If not confirmed, retain the in-session form/reference, lock editing and expose a read-only “核对发布结果” action, not another insert. Only confirmed success clears that mode. This does not add durable recovery, transactional event publication, server-side publication idempotency, cleanup/retention policy or an acceptance claim for real weak networks; failed initial draft inserts and partial events remain known limitations.
- **Rationale:** A route-by-route audit at 390- and 320-point widths found that duplicate banners, crowded narrow columns, keyboard overlap risk, and inconsistent fixed controls made otherwise polished screens feel web-like. A shared mobile surface standard makes the prototype coherent and keeps the smallest supported phone layout usable.

## D-031 — Uniform Social Content Surfaces

- **Date:** 2026-10-04
- **Status:** Accepted for prototype
- **Decision:** Repeated social content uses consistent neutral surfaces. Home posts share one white card treatment regardless of content type; type and topic are expressed through compact blue metadata. The Messages inbox uses one white conversation list with avatar, name, time, preview, and blue unread state. Activity shortcuts share one neutral panel rather than separate colored cards.
- **Supersedes:** The part of D-028 that used different paper colors and card tilts to create rhythm across every post or conversation.
- **Brand boundary:** Pool blue remains the primary signal for selection, unread state, compact labels, links, and important actions. Coral, yellow, and lavender remain available for restrained background decoration and occasional major feature moments, not item-by-item classification.
- **Rationale:** Current Chinese social products keep high-frequency feeds and inboxes visually stable so people scan identity, text, time, and unread state without first decoding color. Uniform surfaces feel calmer and more premium while preserving the product's blue identity.

## D-032 — Post Cover System

- **Date:** 2026-10-04
- **Status:** Accepted for prototype
- **Decision:** Give ordinary posts one consistent 3:4 image area in the Home feed. A contributor may select one image or use the built-in tool to turn the title/opening line into a simple title image. Uploaded images appear as real previews in Home and Post Detail. Generated title images are deterministic interface composition, not AI-created artwork.
- **Publishing boundary:** Present Generate Title Image and Upload Image as two direct choices with a live preview. Image selection uses one 3:4 crop. Do not add prompt engineering, style marketplaces, or generative-image cost and moderation to the MVP.
- **Visual boundary:** Keep the card and generated image predominantly white. A title image contains only the essential title with small, restrained blue detail; it must not repeat topic, type, mascot, marketing copy, and other metadata already shown below. The title remains accessible text outside the image; avoid repeating a long excerpt in compact Home cards.
- **Data and safety boundary:** The MVP accepts one image per post, stores it in an access-controlled Supabase Storage bucket, and records only the media path and basic metadata on the post. File type and size are restricted; broader media moderation remains required before public release.
- **Rationale:** A stable visual area makes the two-column feed easier to scan and prevents text-only cards from feeling either empty or overfilled. A Xiaohongshu-like separation between content image and white card metadata preserves user photography while giving text-first contributors a lightweight way to create a useful first image.

## D-033 — Multimodal Post Progression

- **Date:** 2026-10-04
- **Status:** Accepted
- **Image preflight correction (2026-10-12):** Validate selected image metadata before replacing the current image, preserving the old selection/text on cancellation or rejection. Before inserting an owned post draft, read the selected local file and recognize its header/actual byte length. Match the existing 100 MiB bucket bound and JPEG/PNG/WebP/HEIC/HEIF image types; derive upload MIME/extension from bytes, not filename or a default JPEG assumption. This is client fail-fast validation, not complete image decoding, moderation, new formats, compression or a cloud-policy change. Upload/initial-draft response uncertainty and durable recovery remain separate limitations.
- **Single-image reading refinement (2026-10-11):** Tapping an uploaded image in Post Detail opens a full-screen, uncropped contain view. Provide bounded 1–3× button zoom, two-axis scrolling, reset, close/system-back and honest loading/error/retry. Keep the underlying post/comment draft mounted; reopening starts fitted. Reuse the current stored image, without download/save permission, new storage, multi-image/video behavior or a native-gesture acceptance claim. The dark viewer is a transient media-reading surface, not app-wide dark mode.
- **Decision:** Use one Post model with an ordered media collection rather than separate social destinations for text, photo, and video. Support generated title images and a single uploaded image in the current implementation; preserve the schema and feed component contract for later multi-image carousels and one-video posts with a poster frame, duration, and native playback route.
- **Feed boundary:** The first media item is the feed preview. Photo/video posts retain their title below the preview. Generated-title-image posts do not repeat the same title below; they show a short context line instead. Multi-image and video indicators appear only when their corresponding behavior exists.
- **Implementation boundary:** Do not upload large video files through the current small-file image path. Video delivery requires resumable upload, poster extraction, playback, compression/transcoding limits, moderation, and failure recovery before the video picker is exposed.
- **Rationale:** Xiaohongshu, Instagram, and TikTok all let one social post carry different media forms while keeping author, caption, interaction, and identity behavior shared. A common model avoids turning each format into a separate product section and lets the community evolve from current text-heavy demo content into a naturally mixed feed.

## D-034 — Square Feed Preview

- **Date:** 2026-10-04
- **Status:** Accepted for prototype
- **Decision:** Use a square (1:1) image area followed by compact title/context and author information in Home cards. Match the composer preview to that feed shape and tighten generated-title typography to fit the square.
- **Boundary:** This changes preview layout rather than rewriting existing media. Keep the current upload crop and separate large-image detail presentation; uploaded previews are centered and cover the square.
- **Supersedes:** D-032's 3:4 Home preview ratio.
- **Rationale:** Review found the portrait preview made each double-column card too long. A square visual area leaves more room for readable text and more content in the phone viewport.

## D-035 — Compact Topic Recommendations and Custom Tags

- **Date:** 2026-10-07
- **Status:** Accepted for prototype
- **Decision:** Recommend available primary topics from title/body locally, show one compact current/recommended topic, and put further choices in a scrollable selector. Support user-defined `#` tags and an explicit `其它` tag in both publishing and owned-post editing.
- **Control boundary:** Manual topic selection is never overwritten. Editing retains the saved topic and only offers hints. Body hashtags are optional tap-to-add suggestions, not silent metadata mutations; a dedicated hashtag input also supports custom labels. Pending input is validated on submission and retained by mode/account like other draft fields.
- **Implementation boundary:** Start with deterministic keyword hints, not paid AI, external text transmission, or advanced semantic ranking. Keep the existing five-tag total limit; labels are normalized, case-deduplicated and limited to 1–30 characters. Resolve labels to canonical tag IDs through owner-scoped database functions, reuse existing active tags, and never revive inactive labels. Custom labels do not expand the default suggested-tag catalog. Public-release moderation/rate controls remain necessary.
- **Supersedes:** The controlled-only/free-form prohibition for client tags in the initial taxonomy specification and D-017; preserves optional metadata and existing ownership/search safeguards.
- **Rationale:** Topic hints reduce classification effort while custom tags allow community vocabulary to emerge. A small shared control keeps writing central rather than presenting a large taxonomy wall.

## D-036 — Functional Completion Before Owner Finishing Review

- **Date:** 2026-10-07
- **Status:** Accepted delivery approach
- **Batched finishing (2026-10-11):** At the owner's request, group approved local implementation, ordinary Web checks and handoff into useful batches rather than asking for each small item. Consolidate later owner acceptance. This does not authorize unspecified cloud writes, permission activation, credentials, publications, reports or device operations. Explicit cover-style refinement (D-046) and later direct-like/Profile polish (D-048) are bounded exceptions to the styling freeze, not an app-wide redesign.
- **Device-work deferral (2026-10-11):** At the owner's request, do not interrupt current finishing with phone-operation tasks. Consolidate outstanding native checks for the owner's later ordinary-use session; the assistant continues bounded local/Web regressions and fixes. Pending native evidence remains pending, not passed or removed from release preparation.
- **Owner-trial refinement (2026-10-09):** Prioritize ordinary browsing/search, posting/editing, comments/saves, conversations/events and profile/account use. Begin owner-only trial and focused finishing without waiting for exhaustive rare-failure, precise response-loss, exclusive-transport or stress/concurrency exercises. The assistant handles bounded routine checks and regression checks where possible; native evidence remains separately labeled. Deferred tests are not passed tests. Keep basic authorization/privacy checks and reproducible blocking defects in priority scope, especially data loss, duplicate writes and cross-account exposure. Trial is not functional-completion certification or public-release approval, and does not authorize new cloud test artifacts, account changes or network/device settings.
- **Decision:** Prioritize running the approved functional journeys over further fine styling. After real backend/permission/safety journeys and native iPhone acceptance pass without blocking defects, freeze feature expansion and hand the whole product to the owner for review, followed by one focused adjustment pass.
- **Boundary:** Use `MVP_COMPLETION_PLAN.md` to distinguish implemented from live/native verified work. This does not change MVP scope, resolve relationship/messaging/event policies, approve cloud writes, or declare public-launch readiness. No completion percentage or fixed date is inferred from the number of screens.
- **Rationale:** A finite handoff gate prevents repeated small refinements from obscuring unfinished core community and messaging behavior, and lets the owner evaluate one coherent version.

## D-037 — Direct Chat Without a Mutual-Follow Gate

- **Date:** 2026-10-07
- **Status:** Accepted for MVP
- **Decision:** Authenticated active users may initiate one-to-one text chat with discoverable active people without first following each other. Provide reporting and blocking. This resolves chat eligibility, not follow-versus-friend semantics.
- **Implementation boundary:** Opening a person/chat page is read-only; create a shared pair conversation on first confirmed send. The current development slice uses private member-authorized storage, server-derived unread markers, client intent tokens for idempotent message retries, and no simulated online/activity labels. Either-direction blocking stops new messages but does not erase existing history; this is a reversible development safety boundary, not a final retention/privacy policy. Do not expose who blocked the caller.
- **Remaining decisions:** Push notifications, long-term retention/deletion, follow semantics and event-group membership remain unresolved. D-084 defines sitewide blocking and content visibility. Cloud application and live QA communications require separate approval.
- **Activation (2026-10-08):** The owner separately approved applying the checked-in direct-messaging migration to SeaXX Dev. It was applied with an explicit transaction; hosted structure/permissions and client empty-state reads pass. This approval does not authorize test-account creation, test messages, block/report changes or public release; two-account/native acceptance is still pending.
- **Rationale:** Requiring mutual follows would obstruct the approved low-friction peer-discovery journey. Basic safety and server-enforced membership are necessary alongside open initiation.

## D-038 — Compact Single-Column Social Reading

- **Date:** 2026-10-08
- **Status:** Accepted for prototype
- **Home header refinement (2026-10-09):** Remove “电商人社区”; combine the left fish mark, centered Recommended / Following / Local tabs and right Search into one compact row. Equal 44-point side lanes center the tabs; a short blue underline marks selection. Only Local shows a secondary city-selection/reselection context row. Filtering, cards and bottom navigation are unchanged; public product naming remains open.
- **Decision:** Remove Home's oversized introduction, “正在聊” heading and Latest tab. Keep one compact fish/community/search header and clickable underline Recommended / Local / Following views, followed by one white post card per row at all phone widths. Retain square media, concise title/context, plain topic/tags, author/avatar and actual like totals; omit card timestamps and content-type pills.
- **Detail boundary:** Integrate return, author/avatar, Follow (Edit for the owner) and Share in one fixed compact bar. Media, title/body, inline hashtags and publication/update time precede personal hide/restore and avatar-led comments. Keep a keyboard-aware bottom comment/like/save/comment-access bar. No invented comment likes, nested replies or share website.
- **Tag boundary:** Blue readable # text replaces chip-like metadata in reading surfaces; highlight body hashtags and append only missing canonical labels without mutating stored text/taxonomy. Tag taps use Search. Publishing/edit selection controls remain unchanged.
- **Supersedes:** D-012 and D-030's two-column Home default, not other screens' layouts. Preserve D-034 square media and D-033 no duplicate generated title.
- **Rationale:** Physical-iPhone review found introductory copy displaced content; the owner explicitly prefers a calmer single-column hierarchy. Attached screenshots are references, not approval to copy branding or unsupported features.

## D-039 — One-Way Follows and Private Feed Feedback

- **Date:** 2026-10-08
- **Status:** Accepted development boundary
- **Contextual entry completion (2026-10-12):** Public Person provides Follow/Following beside Chat, including peers with no posts; reuse the existing actor-scoped relationship table and desired-state write. Hide self-follow, send guests to Sign-in, confirm by exact actor/target read, lock duplicates and require read-only reconciliation after uncertain writes. Account/target disposal suppresses stale completion; focus rereads and a confirmed local follow renews D-053's aggregate read. This completes the approved relationship journey without new roster, notifications, migration or authority for live test interactions.
- **Decision:** One-way follow of active public peers supplies Following without a mutual gate or changing chat eligibility. Post likes have real aggregates and one reversible record per authenticated account/post. Local uses a manually chosen region matched to authors' public profiles, without GPS/IP inference. “不喜欢” privately hides only that post from the acting account's Home views, reversible in Detail; no deletion, reporting, punishment or effect on others' feeds.
- **Persistence boundary:** Private owner-readable follow/like/hide rows, checked idempotent desired-state RPCs and anonymous published-post aggregates without liker lists. No fake counts, optimistic success, automatic resends, follow notifications, friends or algorithmic downranking. Recommended initially retains newest-first ordering; city choice stays in-session.
- **Activation boundary:** The checked-in migration needs separate SeaXX Dev activation approval. Missing service is explicit, not simulated persistence. Actual cloud mutations and native UI journeys require their own acceptance.
- **Activation (2026-10-08):** After separate action-time owner approval, applied `202610080001_social_feed.sql` to SeaXX Dev in an explicit transaction. Hosted read-only checks pass for three RLS tables, owner-only SELECT policies, five RPC privilege/search-path boundaries and absent direct authenticated writes. New interaction tables are empty and existing content/account/event/chat counts are unchanged. Web aggregate/Recommended/Local/empty Following reads and enabled Detail controls pass; this is not authorization or evidence for actual test interactions, native persistence, or public release.
- **Supersedes:** The follow-only versus mutual-connection uncertainty for this first slice. Future mutual connections, follower visibility, notifications and broader blocking/privacy remain open.
- **Rationale:** The owner separately confirmed one-way following and manual-city/private-hide behavior so tabs have useful distinct meanings with a small reversible scope.

## D-040 — Search Entry and Selectable Cities

- **Date:** 2026-10-08
- **Status:** Accepted for prototype
- **Decision:** Header Search opens an entry screen with account-isolated in-memory recent searches and editorial keyword prompts. Submit explicitly before showing actual results and All (posts) / People / Events filters. Tag links may open an already submitted query. History is capped at eight and clearing requires confirmation; it is not cloud analytics, durable storage, a hot ranking or personalized recommendation.
- **Local boundary:** Search a small city catalog by Chinese/English name or alias and select a canonical region, rather than submit arbitrary text to the feed. Current matching still uses authors' public profile regions without GPS. The initial six-city catalog is reversible, not global coverage or a permanent location policy.
- **Deferred direction:** The owner intends future Local discovery to respect per-post local visibility or attached location. Consent, location precision, retention and fallback rules need separate design before implementing that model; do not treat current author-region matching as the final policy.
- **Rationale:** A useful search landing avoids immediate filter overload. Canonical city choices fix Chinese/English mismatches without collecting device location.

## D-041 — Lightweight Comment References

- **Date:** 2026-10-08
- **Status:** Accepted development slice
- **Decision:** While composing, offer @ to choose a public peer's display name as plain text and + to quote a public post using a short title and validated installed-app post link. Preserve surrounding draft text and cursor selection; retain the existing 3,000-character validation and server-confirmed submission behavior. References use the existing text comment storage.
- **Boundary:** No identity-bound mentions, @ notifications, copied full posts, rich attachment schema or private chat links. Image, camera, group links and places are explicitly marked unavailable until their backend and safety flows exist. This limited, owner-requested future-tool outline is an exception to D-030's omit-unimplemented-controls rule, not simulated functionality.
- **Activation:** This slice does not activate the separate follow/like/hide migration or authorize live comment/test interaction writes. Actual reference persistence, native keyboard/modal behavior and link opening still require acceptance.
- **Rationale:** Small text-based extensions make discussion more useful without prematurely building a full media composer.

## D-042 — Optional Self-Declared Company Context

- **Date:** 2026-10-09
- **Status:** Accepted; activated in SeaXX Dev, live/native acceptance pending
- **Decision:** Company is an optional, maximum 120-character self-description on Profile. It defaults to private; the owner can opt into public display or clear it. Public display requires both an active public profile and that company's visibility opt-in. An empty name is private. This is not verified employment, an organization membership, a canonical company page, or company management authority.
- **Persistence:** Private `profile_company_details` rows, owner-only direct reads, public-safe `profile_company` projection and one authenticated atomic profile/company Save. Only existing editable identity fields are updated; supplied account/status/visibility/organization rights are ignored. No partial fallback after an uncertain company Save. Missing RPC disables company editing without disabling existing profile editing. Other read errors preserve failure rather than substituting an empty company.
- **Rationale:** The owner approved the smallest optional company context without introducing corporate administration or verification.
- **Activation:** Approved batch covers checked-in code/migrations, local SQL and client tests only. Hosted permission changes and real profile/test writes require separate grouped confirmation.
- **Activation record (2026-10-09):** After separate action-time approval, applied `202610090002_profile_company.sql` together with the event-group migration in one explicit transaction. Hosted RLS/grants/search-path and owner/anonymous empty-projection checks pass; authenticated Web company editing is enabled. Existing profile fingerprints are unchanged and no company row or Profile Save was created. Real private/public/clear/atomic-failure and native acceptance remain pending; other environments still require activation.

## D-043 — Explicit Lightweight Event-Group Membership

- **Date:** 2026-10-09
- **Status:** Accepted; activated in SeaXX Dev, live/native acceptance pending
- **Decision:** The canonical creator of a published event can explicitly enable its one group and join. Active authenticated users explicitly join, without approval or follows. Only active members of a still-published event can read history and the member list; members see display names/identifiers, not private profile/contact fields. Leaving revokes future reads and sends, retaining messages; explicit rejoining restores historical access. The organizer may leave/rejoin without changing event ownership. Organizer removal retains a tombstone and prevents self-rejoining; no restore/role-transfer/complex-admin flow is added.
- **Safety:** Conversation-level reporting and organizer removal. Existing direct-message blocking remains direct-only and does not hide shared-group content. Group reports are visible only to their reporter and privileged operators; staffing/review operations remain a release requirement. No automatic message deletion, retention promise, push, group-link attachments, RSVP or public participant roster.
- **Implementation:** Independent group/member/message/report tables, checked membership changes, immutable send/report retry tokens and group-row serialized writes. History, members and inbox are paged at 50. Client state is account/event isolated, clears on lost access, and revalidates on focus/foreground/Realtime plus a 15-second foreground check because revoked members may no longer receive RLS-filtered change events. Server authorization is immediate; already downloaded content cannot be remotely erased and UI invalidation is not instantaneous. No durable offline message/draft storage or end-to-end encryption is claimed. Inbox uses stable identifier pagination for this reversible slice, not a permanent ranking policy.
- **Rationale:** Explicit, understandable event discussion supports approved community-building without a full group administration system.
- **Activation:** Same local-only boundary as D-042. No hosted migration, group creation, join, message, acknowledgment, report or removal is authorized by this batch. Live two-account delivery, concurrency, permission and native/weak-network acceptance remain pending.
- **Activation record (2026-10-09):** The later, separately approved schema-only batch applied `202610090003_event_groups.sql` with D-042 to SeaXX Dev. Four group tables have RLS, no anonymous reads or direct client writes; seven combined RPCs have intended grants and fixed empty search paths. Members' read cursors remain private; both group Realtime tables are configured. Rollback-only authenticated/anonymous checks pass for empty inbox/nonmember denial; Web shows the real empty group inbox and unopened event preview. All new tables remain empty, existing profile/event/message fingerprints and content/chat counts unchanged. No group enable/join/send/read/report/remove action or real profile edit was performed. Live two-account/concurrency/native/weak-network acceptance still requires separately approved exact QA writes.

## D-044 — Recruitment and Collaboration as Optional Ordinary-Post Tags

- **Date:** 2026-10-11
- **Status:** Accepted
- **Decision:** People, including people posting on behalf of a business, may publish recruitment and collaboration requests through the normal post composer. Offer compact optional `#招聘` and `#寻求合作` shortcuts in ordinary-post creation and owned editing. Either, both or neither may be selected; they share the existing five-tag limit and can be removed. Do not infer a marker from keywords or the “招聘与团队” topic.
- **Implementation:** Reuse existing canonical tag IDs/custom-label persistence and Search indexing, without a schema migration or new post type. Explicit intent tags lead the existing plain-blue hashtag line so a long topic does not obscure them; tag taps use the existing Search route. Manual custom tags and draft/owner-save safeguards remain unchanged. Events do not receive these shortcuts.
- **Boundary:** No separate recruitment board, mandatory form, applications/resumes, enterprise-account administration, verified-employer claim, matching, payments or new notifications. A future dedicated area remains a possibility, not an approved implementation requirement.
- **Rationale:** Make opportunities recognizable and discoverable without fragmenting the community or making ordinary posting harder.

## D-045 — Explicit Private Post Reporting

Collection-only refinement (2026-10-13, D-059): currently collect private records/receipts only; adjudication, staffed review and response targets are future work. New submission copy says collected, not waiting for a presently staffed review. Existing stored statuses are preserved, not rewritten by this refinement.

- **Date:** 2026-10-11
- **Status:** Accepted; activated in SeaXX Dev on 2026-10-12, actual report submission acceptance pending
- **Decision:** Provide a contextual Post Detail report action, separate from personal “不喜欢”. Authenticated active users explicitly submit a 1–500-character reason, then receive a server-confirmed report identifier/status. Reporter and authorized operators alone may read the reason/receipt. Do not automatically hide, delete, downrank or punish; no author notification or public report count.
- **Implementation:** Reuse `reports` with `community_post`, server-derived reporter/initial status and an immutable client request UUID. Exact retries reuse the same reason/target/ID; uncertain results retain input and allow read-only confirmation or deliberate retry. Closing collapses the panel, not recall; account/post remount clears local private state. No durable draft or report-history destination.
- **Activation:** `202610110001_post_reports.sql` was explicitly approved and applied to SeaXX Dev on 2026-10-12 together with D-046. Three checked RPCs replace legacy direct report writes; owner-only SELECT remains. Hosted read-only role/grant/capability checks and the non-submitting Web panel pass; existing data fingerprints are unchanged. Existing direct/group reports use separate tables and are unaffected. Actual QA report submission still needs separately scoped approval; other environments require activation, and missing service explicitly disables Submit.
- **Operations:** Manual review through an authorized backend remains necessary. Staffing, response targets, retention and broad sanctions policy remain open; implementation is not staffed moderation or launch readiness.
- **Rationale:** Reporting is already approved MVP scope, but the generic table alone did not provide a usable public-post flow.

## D-046 — Selectable Human-Scale Text Covers

- **Date:** 2026-10-11
- **Status:** Accepted; selected-style schema activated in SeaXX Dev on 2026-10-12, real publication acceptance pending
- **Detail continuation (2026-10-12):** At the owner's request, show the same code-composed square cover directly below the author bar in Detail without requiring an uploaded URL. Respect stored style/stable Auto; retain full title/body below, including text beyond the bounded cover title. Photos keep their full-image viewer, video posters stay distinct and missing known uploads are not fabricated as generated covers. No upload/schema or external generation is added.
- **Decision:** Add four simple code-composed cover styles: white paper, warm ruled note, paper collage and pool blue. Keep Auto as the default, stable from the normalized title; allow an explicit override in a small horizontal selector and a dismissible enlarged preview. User photography remains preferred when selected and hides template controls.
- **Boundary:** Styles affect only the square cover, not card/inbox colors or content classification. Use the user's essential title only, without fabricated photographs, people, handwriting claims, stats or marketing copy. No external AI/text transmission, image-generation charge, style marketplace, additional uploads, fonts or native dependencies.
- **Persistence:** Optional `posts.cover_style` stores only a bounded style key. It joins the initial owned draft insert and is confirmed before publication, rather than saved after success. Missing capability rejects a selected-style publication before creating a draft; Auto/photo publication remains backward compatible. Separate optional-column reads keep existing environments readable. Preview/feed/Search/Person use the same composition, while photo/video rendering is unchanged. Current text editing retains the saved style; a separate existing-post style editor/exported bitmap is not part of this slice.
- **Draft safety:** Preserve selection across mode/tab switches, validation/failure and photo→text switching; reset only on confirmed publication of that mode or account change. Title/body are not rewritten. Automatic previews derive from the same bounded title across preview and feed, never a fresh random value.
- **Supersedes:** D-032's generated-cover mostly-white-only restriction, not white card surfaces or D-034 square sizing. `202610110002_post_cover_styles.sql` was explicitly approved and applied to SeaXX Dev on 2026-10-12 with D-045; nullable four-value constraint and active-account capability pass read-only checks. All 17 existing posts retain null style metadata and unchanged other fields. Other environments still need activation; actual selected-style publication is not inferred from schema readiness or preview.
- **Rationale:** The owner explicitly requests more variation, playfulness and authenticity without making publishing complex.

## D-047 — Preserve Full Photos with Optional Basic Editing

- **Date:** 2026-10-12
- **Status:** Accepted; local implementation, native acceptance pending
- **Reported layout correction (2026-10-12):** The phone screenshot exposes Cancel/Done overlapping the status bar. Editing, large-photo and title-cover preview modals now own a SafeAreaProvider with native SafeAreaView inside, without stale initial window metrics or guessed status-bar heights. Cancellation, explicit completion, processing locks and original-image preservation remain. Publish title input gains explicit line-height and sufficient vertical padding/minimum height, without changing text/validation. Local checks do not close refreshed phone acceptance.
- **Decision:** Post selection no longer forces a square crop. Preserve the complete selected composition by default; Home keeps its square centered preview while Detail/enlarged preview fit the full stored photo. Offer a secondary local editor with original/1:1/4:3/3:4, bounded zoom and drag positioning, quarter-turn rotation and reset.
- **Safety:** Retain the original selection in this session; every edit starts from it, not a previously cropped output. Only explicit Done replaces the selected image. Cancel, loading/processing failure and invalid selection preserve the current image/body. Lock parent publication while editing and prevent duplicate processing. Do not overwrite the album or upload until normal explicit publication. This preserves composition, not a guarantee of byte-identical platform picker output.
- **Implementation:** SDK-compatible `expo-image-manipulator` is lazy-loaded; edited output is PNG, preserving transparency. An older development binary reports that an update is needed for processing while retaining original-photo publication. On 2026-10-12 CocoaPods integration and an unsigned arm64 Debug iOS build pass, including the native module. Phone installation/signing and happy-path checks remain pending; a successful build is not runtime acceptance. Existing type/100 MiB preflight remains; edited PNG may be larger and must still pass it.
- **Boundary / supersedes:** Replaces D-032/D-034's forced square-upload assumption, not square Home sizing. No filters, drawing, multiple images/video, album rewrite, new cloud permission or durable drafts. Durable draft/recovery work remains a separately assessed limitation, not an additional mandatory feature introduced by this finishing request.
- **Rationale:** Uniform feed previews must not destroy user photography; optional small tools cover ordinary composition adjustments without a heavyweight editor.

## D-048 — Direct Feed Likes and Quiet Personal Profile

- **Date:** 2026-10-12
- **Status:** Accepted owner-requested finishing
- **Decision:** The Home-card heart directly likes/unlikes the post using D-039's existing persistence, rather than opening Detail. Batch-read current-account states and actual totals; display confirmed selection/counts, lock pending actions, re-read on return, and require read-only reconciliation after failure before another deliberate toggle. Guests enter Sign-in. Keep image/author navigation independent.
- **Presentation:** Keep the single-column square-media Home. Logged-in Profile uses a quiet white identity/bio/edit area, uniform neutral statistics, then published/saved lists. Omit empty-field rows; all existing fields remain in the guarded inline editor. Bound long introduction previews; keep private company labels and canonical Save/account isolation intact. Detail secondary text gains readable contrast and slightly larger type, without changing bottom safe areas.
- **Boundary:** Explicit bounded exception to D-036's styling freeze, not a new feature area, relationship policy, cloud migration or authorization for real QA interactions. Existing backend likes were verified earlier; this new entry's local/component/Web read evidence is separate from actual new-entry mutation/native acceptance.
- **Rationale:** Contextual direct actions and a content-led Profile remove unnecessary taps and decorative/form-like clutter while preserving the approved simple mobile model.

## D-049 — xx Default Nickname and Explicit Seed Labels

- **Date:** 2026-10-12
- **Status:** Accepted owner-confirmed correction
- **Decision:** Use lowercase `xx` as the default nickname, prefilled at registration and applied when none is supplied. Users may choose another name; retain blue-fish default avatars and keep the public product name open. `xx` is not a unique account identifier.
- **Existing-data boundary:** Do not mass-rewrite existing `momo`, “新用户” or custom names. Rename only the eight specifically approved non-login cold-start principals to `xx·示例01`–`xx·示例08`, preserving biographies/disclosures, IDs, posts and restricted batch manifests. Update those eight Auth display-name metadata fields to match, without credentials/sessions or login changes.
- **Implementation:** Shared client fallback and blank-signup handling; replace existing server registration/private-chat/group-name fallback text without changing signatures, security modes or grants. No new relationship, privacy or account capability.
- **Supersedes:** Only D-026's `momo` fallback-name choice, not avatar/brand architecture. The original sealed content pack remains an import-history snapshot; the rename receipt records current hosted names.
- **Activation:** Applied once in SeaXX Dev on 2026-10-12 local time with exact old-name/manifest/function preimages, unchanged unrelated-row hashes and function security/ACL checks before commit. The eight names and 17-profile/41-post totals are recorded in `mobile/content/cold-start-20261012.name-update-receipt.json`; Home/Person and registration prefill are Web-read verified without signup or real interactions. Native acceptance remains pending.
- **Rationale:** The owner explicitly confirmed `xx` as the product's neutral user label and approved numbered, visibly fictional Dev names while preserving real-user choices.

## D-050 — Numbered Display Names for the Eight Dev Personas

- **Date:** 2026-10-12
- **Status:** Accepted owner-requested correction
- **Decision:** Replace only the eight D-049 seed names with `xx_0000001`–`xx_0000008` (lowercase prefix, underscore, seven-digit ordinal), including their matching Auth display-name metadata. Preserve the fish avatar, fictional bios/body disclosures, IDs, posts and restricted manifests.
- **Boundary:** Supersedes D-049's `xx·示例NN` presentation only. New-user blank fallback remains `xx`; no bulk change to other users, new account, global unique-number allocator, credentials/session/login or permission change.
- **Rationale:** The owner prefers a simple numbered nickname without a sample label in the name. Fiction remains visible in content and developer cleanup uses the restricted manifest, not the nickname.
- **Activation:** Committed once in SeaXX Dev on 2026-10-12 local time, with exact prior-name/manifest/non-login checks and unrelated-data/function preservation guards. Totals remain 17 profiles/41 posts; separate `mobile/content/cold-start-20261012.numbered-name-receipt.json` retains actual names/time. Home and Person readback pass; no application runtime/schema/default change or native action.

## D-051 — Separate Public Account Number and Editable Name

- **Date:** 2026-10-12
- **Status:** Accepted product direction; exact migration/backfill separately approved and activated in SeaXX Dev on2026-10-15; live new-signup/email/native acceptance pending
- **Decision:** New users receive a server-assigned globally unique seven-digit decimal string with leading zeros preserved. Keep it separate from `display_name`; blank signup names become `xx_<number>`, while user-chosen names may repeat and remain independently editable. Profile/Person show the number separately. Operators can primarily find accounts by the indexed number, then resolve the immutable UUID.
- **Identity boundary:** `profiles.id`/Auth UUID stays the stable primary/FK/authorization identity. A public number is not a password, credential or number-based login. User-customizable account numbers are approved future direction; this MVP provides allocation/read-only display only, with no edit UI/RPC. Custom format, frequency, reserved words, former-number reuse and audit policy need a later decision.
- **Implementation:** Text column, unique/format/non-null constraints, atomic bounded non-cycling server sequence and restricted trigger. Ignore caller-supplied numbers; numbers cannot be directly edited by client roles. Preserve existing SELECT/RLS. Registration checks capability before Auth submission; a missing migration blocks signup honestly, not silently creating unnumbered/`xx` accounts. Profiles remain readable without the new column. Number exhaustion fails rather than truncating/recycling or leaving a partial Auth account.
- **Existing-data scope / activation:** Exact one-time migration/backfill separately approved/committed in Dev at `2026-10-15T23:44:48.356172Z`:17 profiles receive17 unique valid numbers, including8 sealed D-050 personas matching `0000001`–`0000008`. Preserve all old names/UUIDs, other fields/timestamps/search/Auth/Storage/content and original security/grants/RLS/triggers. Pause only timestamp/search metadata triggers under a write lock and restore both before commit; never pause ownership/security checks. Exact original signup body/count/seed/hash/map and all unrelated rows/ACLs guard the transaction. Read-only checks and own/public Profile reads pass; receipt `evidence/account-number-activation-20261015.json`. No new cloud account, email, credential/session/device operation or genuine signup test was authorized/performed. Other environments need separate activation.
- **Supersedes:** D-049's generic `xx` signup prefill/default and D-050's no-global-number-allocation boundary, not their preservation of existing names or seed disclosures. Legacy missing-label rendering may still use `xx`.
- **Rationale:** Familiar public account numbers make support/administration unambiguous while a separate display name stays personable; retaining UUID keys lets future number changes avoid breaking posts/chat ownership.

## D-052 — Social Profile Header and Personal Content Tabs

- **Date:** 2026-10-12
- **Status:** Accepted owner-requested reference-based layout
- **Decision:** Adapt the supplied social-profile reference into a light SeaXX Profile: one top-right Edit action, larger avatar/name/account-number/context identity, compact inline confirmed published/saved/comment counts, then bio/company/expertise. Use a pale-blue header and white rounded-top content area with working Published/Saved underline tabs, not two stacked lists. Saved explicitly says owner-only. Content uses two square-cover columns with uploaded media/selected title-cover styles; do not repeat generated titles in captions.
- **Boundary:** Existing owner editing, canonical Save, cancellation/sign-out/unsaved protections and account isolation remain. No fabricated follower/received-like totals, history/group/QR/share shortcut, new private-list visibility or bottom-navigation changes. Preserve genuine zero vs loading/error unknown counts. Cover read failure preserves the post and shows unavailable, not a guessed generated image. No cloud writes/migration activation or device operation is authorized by this visual request; D-051 activation/backfill remains pending.
- **Supersedes:** D-048's stacked Profile lists/centered statistic presentation only; Home likes and other D-048 constraints remain.
- **Rationale:** Identity above a single switched visual collection matches a familiar mobile social hierarchy while limiting the screen to actual MVP data and actions.

## D-053 — Real Following, Follower and Received-Like Totals

- **Date:** 2026-10-12
- **Status:** Accepted owner-requested MVP completion; local implementation ready, Dev activation pending separate approval
- **Decision:** Profile and visible public Person show `关注 / 粉丝 / 获赞`. Following/followers count current stored outgoing/incoming follow edges; received likes count current likes across the user's published authored posts, not distinct likers, historical likes, drafts, comments or saves. Unfollow/unlike/deletion/unpublication changes the next read. Personal published/saved totals move into their owner-only collection tabs rather than the public social-stat row.
- **Privacy:** Public aggregate totals are allowed for active public profiles; an active private profile's totals are owner-only. Missing/inactive/non-visible targets return no totals. Do not expose follower/following/liker identities or private saves; existing actor-scoped raw-table RLS/grants stay unchanged. Follower-list visibility and follow notifications remain open, distinct from accepted public counts. This slice adds no roster destination or new relationship rule.
- **Implementation:** A narrow security-definer read-only RPC with fixed empty search path and an incoming-follow index computes the three totals in one statement; no stored counters or synthetic engagement. Profile/Person share account/target-keyed focused reads with late-response suppression, exact confirmed zeros, unknown/loading/error placeholders and deliberate read-only retry. Compact labels retain exact accessible counts. Existing follow/like actions remain unchanged.
- **Activation boundary:** `202610120003_profile_social_counts.sql` plus a data/function/RLS-preserving atomic activation artifact are prepared and locally tested. Only this migration's Dev activation has been requested; do not infer approval for D-051, new interactions or Auth/device operations.
- **Supersedes:** D-052's use of personal published/saved/comment totals in the identity row, not its layout, anti-fabrication, owner-editing or private-collection safeguards. One-way following remains MVP, not a deferred capability.
- **Rationale:** Real relationship and content-response totals are a necessary expression of the already approved social MVP; absence of fabricated data is not a reason to omit genuine follower/like statistics.

## D-054 — Body Hashtags and Source-First Publishing

- **Date:** 2026-10-12
- **Status:** Accepted; locally implemented, native/live acceptance pending.
- **Decision:** Remove visible topic selection and separate tag/intent controls from publishing and owned editing. Users write optional `#标签` directly in the body; recognize and normalize complete labels for the existing canonical-tag/custom-label persistence and Search paths. Recruitment, collaboration and `其它` remain ordinary explicit hashtags, never keyword-inferred markers. Reading surfaces append only actual tag associations, not the internal topic/type.
- **Compatibility:** Keep the existing required topic field hidden: new posts use the existing configured default, without claiming semantic classification; edits retain their saved topic. No taxonomy migration or existing-post rewrite. Owned editing locally appends missing readable saved labels to the body; opening does not save. After confirmed loading, body tags are authoritative on explicit Save, with changed text/tags using the existing owner-scoped atomic path. If RLS hides a legacy label, preserve its distinct ID without inventing a visible placeholder or merging it with other unreadable associations; do not reactivate it or offer it to other posts. Preserve the existing five-tag total (including retained IDs)/1–30-character bounds with explicit errors, not truncation; URL fragments and code are not tags. Loading a form does not validate unrelated old body tokens, allowing the owner to fix them before Save.
- **Flow:** The navigation + opens Album / Camera / Text. Selected/captured photos first open the existing basic local editor; Next confirms the composition and opens writing. Cancel/failure retains prior content; account disposal ignores late results. Camera permissions follow an explicit native user choice; Web camera is unavailable. Text leads directly to writing and a generated cover. The main form retains only compact media/context controls; Auto/four cover styles expand in the preview. Post/Event modes and guarded in-memory drafts remain.
- **Future:** Content-based tag recommendations and real tag popularity are a later direction, not implemented counts/ranking. Algorithm, counting/visibility and retention details remain open. Do not copy music, live streams, filters, multi-image editing, polls or AI tools from reference screenshots.
- **Supersedes:** D-035's visible topic/manual tag-selection UI, D-044's dedicated intent shortcut row, and D-046's permanent source/style rows only. Existing ownership, publication uncertainty, optional tags, photo composition, search and privacy constraints remain. This grants no cloud migration, real publication/upload, Auth or native-install action.
- **Rationale:** Let users start with the content they have, keep writing uncluttered, and let community vocabulary emerge without a required taxonomy choice.

## D-055 — Inline Tags, Separate Event Creation and Explicit Local Drafts

- **Date:** 2026-10-12
- **Status:** Accepted owner-requested functionality; local implementation, hosted/native acceptance separate.
- **Decision:** Paint recognized hashtags blue directly inside the post/event body editor; the ordinary controlled input retains text/cursor/selection/IME ownership, without a duplicate tag line. Reading taps open actual published-tag collections, newest-first (initial 30), not keyword matches or a new primary board. Reuse media/author/confirmed-like cards; no fabricated heat, membership or ranking.
- **Creation:** + offers Album / Camera / Text / Create Event / Drafts. Post and Event are separate full-height secondary composers, not mode tabs. Both support one photo/poster, existing basic editing, explicit selection removal and contextual Album/Camera replacement. Removal never deletes album/remote media; generated covers remain available. Event media reuses post-media ownership/type/size/preflight before candidate rows; time/place/link validation stays. No schema/grant change, multiple-image/video feature or real upload is authorized by this implementation request.
- **Draft boundary:** Smallest disclosed persistent box: this device/browser, by account, no cloud sync. Only explicit Save Draft creates a resumable record containing writing, event facts, style, image and editing original. New creation starts blank; leaving offers Save / Discard / Continue. Discard does not silently save; discarding resumed edits retains the last saved version. Confirm local deletion; it is not album deletion/post recall. Uninstalling/clearing app or browser storage can lose drafts. App-level account isolation is not encryption, cloud backup or a shared-device security guarantee.
- **Integrity:** Native image copies precede metadata commit; Web uses one IndexedDB record/Blob transaction, not temporary blob URLs. Failed Save retains input/previous records; failed loading blocks empty replacement saves. Duplicate/conflicting saves/photo/writes lock, account disposal suppresses stale completion. Saved-draft publication is durably held before sending, records a known exact uncertain reference and cleans the record only after confirmed success. Missing references stay held for manual checking, not blind resend. This does not solve first-response loss, atomic Event publication, server idempotency, orphan cleanup or cross-device conflicts.
- **Supersedes:** D-030/D-046/D-054's tab-retained unsaved post/event forms and no-persistent-publishing-drafts boundary; D-054's three-option menu and detection line. Existing owned-post/Profile/comment/chat safeguards are unchanged; the box covers new post/event composition only. Topic taps replace Search-only tag navigation, not global Search. Pending migration approvals/device work stay separate.
- **Rationale:** Posters belong to activities; deliberate saving, not a hidden old form, determines what users resume later.

## D-056 — Compact Authoring Tools and Public References

- **Date:** 2026-10-12
- **Status:** Accepted owner-requested refinement; local implementation, live/native acceptance separate.
- **Decision:** Below post/event writing, offer optional # Topic / @ User / Quote Post / Opportunity Label tools and Choose Place. Insert # at the cursor; recruitment/collaboration shortcuts insert ordinary editable body hashtags. No polls, fake heat, required classification or new board.
- **References:** Blue @names/quoted titles retain public user/post UUIDs, not name-based guesses. Local drafts retain text/ranges/IDs; explicit publication/owned Save serializes restricted app links into existing body storage. Reading opens current visibility-checked Person/Post routes. Untouched references survive edits; changing a token removes its link. Unselected @names remain text. D-080 adds typed candidates and separately gated paired post alerts; legacy APIs and D-041 comment @ remain non-notifying. No private-chat links or attachment schema. Existing-post editing still has no durable drafts.
- **Places:** Existing six-city catalog keeps an editable city row separate from writing and serializes it as a final line. No GPS/IP/exact address/POI service, structured location, Local consent inference or change to author-region filtering. Future post-level Local visibility/precision/retention remain open; canonical Event facts stay separate.
- **Image defect:** Device logs show `Cannot find native module 'ExpoImageManipulator'`. Nonthrowing runtime capability probing precedes processing import; old binaries get an early update notice and disabled unavailable transforms, retaining Cancel/original confirmation. Actual phone processing still requires later installation of a binary with the integrated module. No automatic installation, album overwrite or native acceptance claim.
- **Supersedes:** D-054/D-055's omission of optional authoring tools only. Keep explicit drafts, guarded publication/media limits and separate Event facts. Pending migrations and device work are not approved by this change.
- **Rationale:** Familiar compact helpers create useful connections without crowding writing or restoring compulsory classification.

## D-057 — Reversible Home Masonry Trial

- **Date:** 2026-10-12
- **Status:** Accepted for owner-requested visual trial; final layout preference and native acceptance remain open.
- **Decision:** Home's three existing feeds use two independently stacked columns instead of synchronized rows/single-column cards. Card order is media → up-to-two-line title → avatar/name + confirmed like total; omit separate excerpt, hashtag/topic line and feed timestamp. Read existing media dimensions for ordinary photo proportions, with 2:3–16:9 preview bounds for extreme images; generated compositions stay square. Missing dimensions may refine the current card on image load, not move it to another column. Use existing feed order and estimated shorter-column assignment, not new ranking.
- **Preserve:** Top-bar/swipe/city/authentication/refresh behavior, real like actions, author and Detail routes; full stored photo in Detail, body hashtags/search, other lists, Profile and composer geometry. Existing media width/height are read, with no schema, new dependency, content rewrite, cloud write, device or permission action.
- **Reversible:** Retain the full-size card treatment for other lists and easy Home rollback after owner review. Do not claim every phone will fit exactly four complete cards; media proportions, titles, text size and screen height affect density.
- **Supersedes:** D-038's one-card-per-row/square-photo Home presentation and its Home-specific excerpt/tag-row layout only, for this trial. D-047 photo preservation and other product rules remain.
- **Rationale:** Increase useful content density while matching familiar mobile social browsing and preserving a simple, tasteful light/blue identity.

## D-058 — Comment Reactions, Continuing Replies and Private Reports

- **Date:** 2026-10-13
- **Status:** Accepted by explicit owner feature request; local implementation/prepared migration, hosted activation and live/native acceptance pending.
- **Decision:** Comments/replies support real like/unlike totals, personal reversible folding without public negative scores, and continuing replies in a two-level visual thread. Roots remain chronological; two replies preview before expansion. The existing composer shows the selected reply target, preserves text on Cancel/change, and displays the addressed person for replies to replies. Long press and an accessible More alternative open Reply / Fold-or-Restore / Report; Fold also has a direct action.
- **Safety:** Server verifies active actors, visible same-post targets and root ancestry; public raw-table/RPC reads share visibility so moderated roots do not leak descendants. Replies have immutable client ID/body/target and server exact-retry/readback; unknown outcomes freeze only that mounted reply until readback/exact retry, while a definitive permission rejection preserves editable text. Existing root-comment writes are retained, not silently declared idempotent.
- **Reporting:** A separate private comment-report table/RPC reuses guarded reason/receipt UI, accepts 1–500-character reasons and fixed-ID retries, and exposes receipts only to their reporter/privileged manual review. Closing does not revoke a report. No automatic hiding, punishment, staffed-review SLA or new moderation role is claimed. Forms remain target/account scoped while mounted; neither reports nor replies are durable local drafts.
- **Preserve/bounds:** No comment images, push/@ notifications, hot sorting, public liker rosters, comment saves/shares or new primary navigation. Profile received likes remain post-only (D-053); changing that metric is future work. Existing data is not rewritten; root-read/write compatibility remains before activation, and missing services show pending controls rather than fake persistence. No cloud write/test artifact/Auth/device action is authorized by this decision alone.
- **Supersedes:** D-038/D-039's no-comment-likes/replies limit only, for the expressly requested slice. Existing privacy, public identity and genuine-state constraints remain.
- **Rationale:** Let conversations develop naturally with familiar low-noise mobile controls, bounded indentation and recoverable, private safety actions.

## D-059 — Comment Sharing, Private Saves and Collection-Only Reports

- **Date:** 2026-10-13
- **Status:** Accepted by explicit owner request; local implementation, hosted activation/live/native acceptance separate.
- **Decision:** Add Share and Save/Unsave to the existing comment long-press/More menu. Share passes the selected comment's author/body and containing post's installed-app link to the OS share sheet; the user chooses a recipient. Do not invent a public website, exact-comment scrolling, in-app forwarding/contact list or sharing statistics.
- **Private retention:** Profile → Saved has Posts/Comments sub-tabs. Comment saves are private to the acting account, independent of post saves and public received-like totals. Retrieve visible saved comments newest-save-first in 50-item cursor pages, with source-post navigation and confirmed unsave. Visibility changes suppress unavailable content; no private-name leakage, public bookmark total or owner parameter for reading other accounts. Missing service is pending, not a successful empty list. Account changes clear private client state; failed/uncertain writes require read-only refresh, not automatic retry.
- **Reports:** Collect explicit reasons and private fixed-ID receipts only for now, across post/comment/direct/group reporting copy. New submissions show collected; no judgment, automatic hide/delete/penalty or promised review response. Existing status values/records remain untouched for compatibility. Future evaluation mechanism, staffing, response targets and retention remain unresolved; this is not public-launch safety certification.
- **Activation:** Amend the still-unapplied `202610130001_comment_discussion.sql` to include actor-private `comment_saves`, saved-state projection and restricted owner-derived paging. It preserves existing rows; this product approval does not execute the migration, change hosted grants, submit interactions/reports or operate a device. The earlier narrower migration question is superseded by the expanded final scope and requires fresh confirmation.
- **Supersedes:** D-058's exclusion of comment saves/shares and D-045's current manual-review implication only; existing visibility, report privacy, reply safety and D-053 post-only metric remain.
- **Rationale:** Useful comments should be easy to retain and share without adding destinations or pretending to operate a moderation mechanism that has not been built.

### D-060 — Stable generated type, app-owned sharing and received post-save totals

- **Date / status:** 2026-10-14; accepted owner-requested refinement. The owner subsequently explicitly approved all three named migrations/permission changes; SeaXX Dev activation and read-only verification pass. Genuine interaction writes and native acceptance remain separate.
- **Reading:** Generated covers paint text only after positive actual layout width, not a speculative 320-point size. Keep existing styles, square geometry, colors and accessible full title; no branding change.
- **Sharing:** Post/selected-comment Share uses a forward arrow and opens an app-owned safe-area sheet first, with selected text and the original installed-app post link. Text is selectable for copying without a new native module. Explicit More optionally invokes system sharing after another choice (after Modal dismissal on iOS). Friends and WeChat/partner destinations are visibly pending, not fake contacts or working-send buttons. No recipient is selected/sent to during checks; full in-app forwarding/SDK integration and exact-comment anchoring remain future work. Supersedes D-059's direct OS-first behavior.
- **Comments:** Body tap chooses the actual reply target and focuses the existing input; long-press/More opens the existing menu. Selection/drafting remains possible before activation, with a notice and disabled reply submission until its target/service is confirmed. Existing real comment likes, private folds/saves, fixed-intent replies/reports and read-only recovery remain; missing services never fabricate successful actions.
- **Metrics:** Detail shows current unique post saves, including true zero; unconfirmed/unavailable is unknown, with read-only retry on error. Confirmed save/unsave refreshes the aggregate. Profile and visible Person separately display Following, Followers, Received Post Likes and Received Post Saves. Received totals sum current interactions across published authored posts, not the account's own saved collection, comment likes/saves, event-only saves or historical removals. Private-profile totals remain owner-only; public targets must be active. Saving identities, per-user activity and private collections stay private. No public comment-save total is added. Supersedes only the former exclusion of public aggregate **post** saves in D-053/D-059; no raw save-table grant/policy is widened.
- **Activation:** `202610140001_post_save_counts.sql` adds two bounded read-only aggregate functions and an index without changing existing content/save rows or raw grants/RLS. The owner explicitly approved it with `202610120003_profile_social_counts.sql` and the expanded `202610130001_comment_discussion.sql`, superseding the unanswered narrower question. All three were atomically activated in SeaXX Dev; existing data and unrelated function/table/policy preservation checks pass. Account numbers remain outside this batch. This does not authorize genuine test interactions or future SDK/recipient integration.
- **Rationale:** Remove first-layout instability, make sharing an app-owned entry, and distinguish received engagement from personal retention without exposing private relationships.

## D-061 — Root Comment Receipts and Designed Interaction Sheets

- **Date / status:** 2026-10-14; owner-requested defect/design refinement. Exact single-policy repair separately approved and activated in SeaXX Dev; genuine new-comment persistence/native acceptance remain separate.
- **Repair:** Preserve the existing root-comment client path and shared visibility helper. SELECT additionally validates the active author's own published root tuple on a published post by an active public author, allowing INSERT RETURNING before the helper can look up the new row. No table grants, RPCs, existing rows or other policies change. Archived roots/descendants and private identities retain their prior restrictions. This fixes a regression from D-060 activation, not server idempotency for root comments.
- **Appearance:** Keep light-first reading and the existing blue/fish branding. App-owned sharing uses a pale-blue editorial header, restrained ocean/sun decoration, content card, softly colored destinations and a clear blue More action. Comment menus use the selected author's real preview, grouped cards and colored functional badges. Pending Friends/WeChat remain explicitly unavailable; no new forwarding/channel capability or fake contacts.
- **Recovery / authority:** Failed/uncertain root sends retain text; read-only Reload checks server state before deliberate retry, never automatic resend. Approved `202610140002_comment_root_receipts.sql` changes only the named SELECT policy; guarded existing-data/function/ACL/RLS/unrelated-policy preservation and read-only hosted verification pass. No genuine comment/interaction/report is submitted by the assistant.
- **Rationale:** Restore ordinary commenting without broadening access, and give new interaction surfaces a recognizable visual hierarchy without making reading noisy.

## D-062 — Quiet Success Feedback and Destination-First Sharing

- **Date / status:** 2026-10-14; accepted owner-requested refinement. Local code and bounded assistant checks; no new cloud/native activation.
- **Feedback:** Ordinary comment/reply confirmation, post save and follow success use their updated list/control state, not a persistent composer-footer message. Keep actionable failures, unknown outcomes and read-only reconciliation. Post hiding confirms near the original hide/restore control; comment folding retains its original in-place indication.
- **Pending comment likes (owner refinement):** Retain the last confirmed count and selected/unselected heart while submitting like/unlike; only fade the affected button to55% opacity. Do not replace/add text, ellipses, spinners or speculative counts. Restore full opacity and update only after confirmed server readback. Existing duplicate-click lock, accessibility busy/disabled state, genuine unknown marker and error/retry behavior remain.
- **Reports:** A verified post/comment receipt closes the form and triggers one nonblocking, safe-area floating “report received” notice for3.2 seconds (after Modal dismissal on iOS/Web). It says collection-only, not a violation finding. Uncertain/failed responses never trigger success; exact-ID recovery/retry remains. Reopening the same form retains its receipt without another notification or write. Account/page disposal removes local notices.
- **Sharing:** Replace the visible share-content card/editorial hero with compact centered “Share to”, a friend-shortcut region above destination entries and an explicitly chosen system More action. Friend forwarding/partner SDKs are still unavailable: disclose that state, show no fake contacts or inference that follows equal friends. Accurate selected post/comment text and original app link remain the system-share payload but are not rendered as a card. This supersedes D-060/D-061 selectable share-card copying/hero, not their app-owned-first or pending-destination boundaries. The centered More label uses explicit line metrics, symmetric padding and no extra small baseline label.
- **Rationale:** Confirm routine actions where their effect is visible; reserve interruptive feedback for exceptional actions and keep sharing focused on choosing a destination.

## Open Decisions

- Sign-in provider order and timing (direction in D-086), SMS/service budget, identity linking, retention beyond D-083, and operator roles beyond D-084's single reviewer. The November16 requests are not authority to provision credentials, delete accounts or grant administrator access.

- Moderation beyond D-084: warnings, automatic penalties, additional reviewers and report retention.

- Future semantic/tag model services, learned/behavioral ranking, long-term weight tuning, broader heat signals, hard-retention operations, other-environment activation and approved QA exclusions. D-075's explicit-topic light hybrid is active in Dev, client1.0.0(7) delivered, phone acceptance pending; D-073's metrics contract remains active. No fabricated heat.

The following are explicitly unresolved and must not be treated as approved requirements:

- Provider verification, ratings, and recommendation mechanisms;
- Search result grouping and ranking;
- Per-post Local visibility consent, location precision/retention and fallback behavior;
- Whether to add mutual connections later, follower-list visibility and follow notifications (the current one-way slice is accepted in D-039);
- Notification settings and content beyond D-086's first-release push scope, and long-term message retention/deletion (see D-037 for direct eligibility, D-043 for lightweight event membership and D-084 for sitewide blocking and content visibility);
- Event RSVP and participant visibility;
- Migration or reuse of the existing resource-directory data;
- Analytics, the choice of crash-reporting service (D-086 M6 requires crash reporting), administrative tooling beyond D-084, and remaining third-party services;
- Business model and pricing;
- Numeric MVP success metrics.
- Custom account-number editing rules: accepted future capability, with format, frequency, reserved values, former-number reuse/audit and lookup UX still unresolved.

When one of these items is resolved, add or rewrite the decision entry and remove the item from this list.
