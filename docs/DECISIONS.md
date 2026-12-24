# Product Decisions

> Decisions in force, grouped by area. Each keeps its original ID so references elsewhere still resolve. When a decision changes, rewrite its entry here; delivery dates, approvals and activation records are in `CHANGELOG.md` and `evidence/`.
> Last updated: 2026-12-24

## 1. Product, scope and process

### D-025 — Social community for ecommerce professionals
SeaXX is a social community for North American Chinese-speaking ecommerce professionals. The product loop is `People → Conversation → Relationship → Opportunity`. The five primary destinations are Home, Community, Publish, Messages and Profile; Search lives in compact header actions. Needs, collaboration, experience and resource offers are ordinary community posts, not official sections. Direct chat, event chat and user-created events are core. Writing must not require choosing a board first; events keep a dedicated composer because time, format and place are facts. The founding team seeds and operates the community as industry participants and does not maintain an official teaching or provider directory.

### D-004 / D-014 — Mobile first, iOS first
The phone app is the primary experience; a desktop experience may be evaluated later. Ship and validate iOS first. Android is a confirmed future target, so specifications and data contracts avoid needless iOS-only assumptions.

### D-010 — Reference products
Use 1Point3Acres as the reference for durable structured knowledge, Xiaohongshu for low-friction mobile discovery and WeChat for private relationship handoff. Never copy any product's interface wholesale.

### D-026 / D-027 — Direct copy and one entry per global action
Use short, direct interface language; keep only guidance needed for completion or safety. Except for Search, each global action has one obvious entry: Publish is the center navigation action, the inbox is Messages and account management is Profile. Contextual actions stay beside the object they affect. Do not add decorative controls that look interactive without a distinct behavior.

### D-036 — Quality priorities
Deferred tests are not passed tests. Data loss, duplicate writes, cross-account exposure and unreachable primary actions are priority defects. Automated and Web checks do not replace phone acceptance, and trial use is not launch approval.

### D-066 — MVP v1 baseline
The implemented scope on 2026-10-15 is **MVP v1**; its baseline is `docs/releases/MVP_V1_20261015.md` with a Chinese counterpart. This is not a claim that every native check passed, an installable release or public-launch approval. Reproduced blockers are fixed as v1 maintenance. The v1 file snapshot is kept only in git history, at commit `6a9f7c8fa37f58b3a91ef21ab9892d662c583a31` under `deliverables/mvp-v1-20261015/` (owner decision, 2026-12-16). Verify it against that directory's `receipt.json`: archive SHA-256 `f935661322ea64332ae0f860fef475219c723342d10cf15aae7621ba227a3090`, manifest SHA-256 `9285ce1463bcd457a5cb282506cd6b0b30e8fc3270a413f6d6c82a18268f447e`. Do not rewrite history on `main`. The snapshot excludes credentials, signing material, database rows and uploaded files; it is not a backup.

### D-074 — Lean, current-truth documentation
Add only what the current need requires and keep documents describing the current product. The working rules are in the root `AGENTS.md` (Documentation Discipline).

### D-086 — First-release readiness and growth direction
Confirmed by the owner on 2026-12-13.
- **Release gate:** Complete the following before any public release: report handling, sitewide blocking and text filtering (M1); public rules, privacy policy and support email in the app and App Store Connect (M2); a production environment separate from Dev, with backups and a migration process (M3); push notifications for direct messages, comment replies and mentions (M4); over-the-air JS updates (M5); crash and error reporting that excludes content and secrets (M6); paginated Home recommendations with a usable experience when too few eligible posts exist (M7; sample and seed content stays excluded unless the owner decides otherwise); onboarding topic selection stored in the account (M8); two-account, multi-user and weak-network testing (M9); and initial real content and founding users (M10). Post web pages and universal links, Home "not interested", in-app feedback, minimal usage statistics, automated image review and search upgrades are accepted follow-ups that may proceed during beta.
- **Sign-in:** Support several sign-in methods over time (phone, email, Google, WeChat), with WeChat as the priority because many target users rely on it. App Store guideline 4.8 requires an equivalent option such as Sign in with Apple once Google or WeChat is added. Provider order, timing, credentials, SMS budget and identity linking remain open.
- **Content seeding:** Never use AI to write posts that pose as real people. Seed content through a labeled official editorial account, posts under team members' real names, interviews written up with the subject's consent, licensed reposts and commitments from seed users.
- **AI:** No user-visible AI in the first release and no posting assistant as a first choice. Functional AI for cross-border sellers is a future direction. Candidates (platform policy and appeal explanations, infringement and compliance pre-checks, US tax and company-registration Q&A, listing and ad diagnosis, logistics quote comparison) await the owner's discussion with partners. Any AI provider, data flow or spend still needs separate approval.
- **Rationale:** Apple UGC and privacy requirements, recovery from data loss and the ability to fix and observe the app after release are prerequisites for real users. Community return visits depend on notifications. Labeled seeding keeps the community credible.

## 2. Platform and distribution

### D-015 — Mobile client
React Native, Expo and TypeScript with Expo Router and an Expo development build. Use Swift through an Expo native module or isolated adapter only when an approved feature cannot be built adequately in the shared layer; no parallel SwiftUI screens. See `docs/architecture/ADR-001-mobile-client.md`.

### D-016 — Backend and search
Supabase: hosted PostgreSQL as the system of record, Supabase Auth, Supabase Storage for user media, Row Level Security for client authorization and checked-in SQL migrations. The client uses only explicitly granted tables, views and functions; secrets and service-role access stay out of the app. Privileged workflows use Edge Functions or another trusted server boundary. PGroonga provides Chinese/English search over a derived, replaceable index; reassess an external search service only on evidence. See `docs/architecture/ADR-002-backend-platform.md`.

### D-067 — TestFlight distribution
Bundle identifier `com.seaxx.app`, EAS project `@carashen/seaxx`, version `1.0.0` with incrementing build numbers and the `testflight` EAS profile. TestFlight builds use the EAS `preview` variables, which point at SeaXX Dev; there is no separate beta backend. Block builds with missing, example or non-public backend configuration. Distribution beyond the owner-only internal group needs separate approval.

## 3. Visual system

### D-070 — SeaXX name and brand identity
SeaXX is the public product name. Use screen approximations blue `#58C9D5` and yellow `#FEE813` (not claimed Pantone conversions) on white/neutral reading surfaces; same-hue darker links and strokes and dark ink on bright buttons keep contrast. Keep destructive/error red. The white ribbon/loop fish is the identity mark in install, splash and Home assets; functional icons keep distinct shapes. See `BRAND_GUIDE.md`.

### D-071 — Reference fish icon and ocean avatars
The install master is the cleaned reference-based fish raster, without screenshot controls or baked launcher corners. Six original ocean avatars (whale, ray, jelly, shell, turtle, nautilus) use their own muted palettes; blue/yellow constrain the icon and interface, not avatar art. Sign-up preselects one avatar at random once and never rerolls it. Store an allowlisted `preset/<id>` marker in the existing avatar field; owned photos take precedence. Legacy null avatars use a stable UUID-derived fallback. Keep versioned preset IDs and artwork available.

### D-085 — System appearance
Follow the phone's light or dark appearance with a dedicated dark palette and unchanged light styling. Preserve authored media colors and in-progress edits across appearance changes.

### D-030 / D-031 — Mobile surface standard
- Primary tabs keep safe-area scrolling and the bottom navigation; secondary routes own one compact top bar. Search results, messages and comments scroll under fixed controls. Input screens avoid the keyboard. Omit controls without implemented behavior. Primary targets are at least 44 points.
- Repeated social content uses uniform neutral surfaces. Blue marks selection, unread state, labels, links and key actions; other accents are restrained decoration, not item classification.
- Reading, chat, form and detail surfaces stay calm.
- Unsaved owned edits ask before leaving and block leaving during a pending save. A newer Auth event outranks an in-flight session read, so a late bootstrap never revives a signed-out or previous account.
- Never delete uploaded media or candidate rows because a request failed. After a final error, read the exact owned result; if unconfirmed, lock the form and offer a read-only check, never another insert.

### D-072 — Calm authentication and explicit states
Sign-in uses a quiet white page with a password eye control that starts masked. Loading skeletons, successful empty states and errors are distinct; read retries are explicit, read-only and at least 44 points. Refresh failure keeps the last snapshot, scoped to the account and screen; private group content is cleared when membership is lost or cannot be confirmed, never kept as a stale copy. Focused reads stop waiting after 20 seconds and ignore late results. A failed uploaded image shows a neutral placeholder with retry, never invented art. Busy actions show a labeled disabled state; pink marks definite errors and pale yellow marks unconfirmed writes, which lead to read-only reconciliation, not automatic resending.

## 4. Home and discovery

### D-006 / D-022 / D-038 — Home structure
Home is the content-first recommended feed with no shortcut blocks. One compact header row holds the fish mark (also an accessible refresh action), centered Recommended / Following / Local tabs with a short blue underline, and Search on the right. Pull-to-refresh keeps the current snapshot while loading and on failure. Left/right swipes move one adjacent feed without wrapping; vertical, multitouch and edge gestures do not switch feeds.

### D-057 — Masonry Home cards
Home feeds use two independently stacked columns. Each card shows media, an up-to-two-line title, then avatar, name and the confirmed like total; no excerpt, hashtag line or timestamp. Photos keep their proportions within 2:3–16:9 bounds; generated compositions stay square. Column assignment follows feed order and estimated shorter column, not ranking. Keep this reversible.

### D-039 / D-048 — Follows, likes and private hiding
One-way follows of active public peers feed Following without a mutual gate. Post likes are real, one reversible record per account and post, with anonymous public totals and no liker lists. The Home heart likes directly; guests go to Sign-in; uncertain results need read-only reconciliation before another toggle. "不喜欢" privately hides one post from the actor's feeds, reversible in Detail. No fake counts, follow notifications or algorithmic downranking.

### D-039 / D-077 — Local
Local matches a manually chosen city against authors' public profile regions, without GPS or IP. Only Local shows a region bar with the current city and a Choose/Change action that opens a full-height searchable city page. The selection is memory-only per account. Future post-level Local visibility needs its own consent, precision and retention design.

### D-075 — Light hybrid recommendations
Recommended favors relevant, useful, recent content with room for unfamiliar authors. Following stays chronological. Settings offers up to five optional topics and a Latest mode, stored on the device per account or guest; no forced questionnaire or inferred interests. Candidates come from recent, topic, own-follow and one-per-author pools; scoring uses topic relevance, freshness, capped distinct-actor feedback and a small own-follow boost, then diversifies authors and topics and may explore one recent low-feedback post in every sixth slot. Only eligible public posts and unexpired, uncancelled events count; personal hides, seed and marked-QA content are excluded and never used as filler. Raw views, reports, follower counts, private chat and new behavioral collection are not inputs. The function returns at most 30 IDs. Latest, a missing recommendation service or a failed read of the local preference go straight to the chronological feed without ranking; real network, permission and malformed-response errors stay errors. Coefficients are reversible heuristics documented in `DISCOVERY_AND_COMMERCIALIZATION.md`.

### D-073 — Tag suggestions, topic activity and view counts
- **Tag suggestions:** optional, below writing and owned editing; up to five active catalog labels from normalized matches and curated aliases. No match means no suggestion; never infer intent or call rules AI. Hashtag typing offers active-prefix lookup, sending only the prefix.
- **Topic activity:** Search shows a rolling seven-day list ordered by distinct authors, posts, last publication and label, with actual counts. Exclude inactive tags, non-public posts and authors, seed and operator-marked QA content.
- **Views:** authenticated, active, non-author Detail reading with at least three seconds of foreground dwell, deduplicated per actor and post over a rolling 24 hours through server tickets. No guest fingerprint, IP or device ID. Public readers see only the aggregate. Dedup state expires after 30 days with lazy cleanup, which is not guaranteed erasure.
- Candidate generation, topic aggregation, view measurement, Home ranking and any paid delivery stay separate. Ads, if ever added, are labeled and never change natural counts.

## 5. Search

### D-008 / D-040 / D-078 — Search
Search is one shared system across posts, people and events, reached from header actions. The entry screen shows account-isolated in-memory recent searches (at most eight, cleared only after confirmation) and the topic list; results appear only after explicit submission. Search is a full-height page: All shows posts, with separate People and Events tabs; posts reuse Home's two-column cards. Post filters are relevance/latest, all/24h/7d/30d/180d and all/image/text, applied on the server before the 30-result cap; capped results are labeled, not given an invented total. Apply confirms choices, Cancel keeps the active ones, Clear keeps sorting and a new keyword resets options. Update filter choices together with server conditions when supported post types change.

## 6. Posts and publishing

### D-017 — Attributed publishing
Publishing requires an authenticated account and attributable profile; no anonymous posts.

### D-033 — One post model with ordered media
A post carries an ordered media collection. Video must not be exposed until resumable upload, poster extraction, playback, transcoding limits, moderation and failure recovery exist.

### D-047 / D-082 — Photos and editing
Posts and events take up to nine ordered images or posters. The first image opens editing, then one composer supports append, remove, per-image edit, set-as-cover and full-composition preview. Long-press and drag to reorder without losing edits. The first image is the cover. Editing never forces a crop: original, free, 1:1, 4:3 and 3:4 crops, drag and pinch, a free-ratio corner handle, accessible zoom buttons, quarter-turn rotation and reset all start from the session's original. Only Done replaces the selection; Cancel or failure keeps the previous image and text. Never overwrite the album. Detail shows the full stored composition. Accept JPEG, PNG, WebP, HEIC and HEIF up to 100 MiB, validated from file bytes before any draft row is created.

### D-032 / D-046 / D-079 — Text covers
Text posts get a code-composed square cover, never AI artwork. Styles are white paper, ruled note, collage and pool blue, plus a stable Auto derived from the displayed copy. Cover copy (up to 80 characters) may differ from the title and body; blank copy falls back to them. The text flow has three full-height steps: cover writing, style choice, then title/body with Draft at the top and Publish at the bottom. Cover copy is display text only, not a source of tags, mentions or search terms.

### D-054 / D-035 / D-044 — Body hashtags
Users write optional `#标签` in the body; there is no visible topic picker. Recognized labels are normalized to canonical tag IDs: at most five per post, 1–30 characters, case-deduplicated, no reviving inactive labels, URLs and code excluded, explicit errors rather than truncation. Recruitment, collaboration and `其它` are ordinary hashtags, never inferred from keywords. A hidden default topic remains for compatibility and is not a semantic classification. Reading surfaces show only real tag associations; tapping a tag opens its newest-first collection.

### D-055 / D-068 / D-069 — Creation flow and drafts
The center + opens an app-owned bottom panel: Album, Camera, Text, Create Event, Drafts. Post and Event are separate full-height composers. Recognized hashtags are blue in the editor on Web and after editing ends on native, where the native input alone paints while focused. Drafts are explicit, per device and per account, without cloud sync; leaving offers Save, Discard or Continue. Native images are copied before metadata commits; Web stores the record and blobs in one IndexedDB transaction. A publication from a draft keeps the draft until success is confirmed; unknown outcomes are held for a read-only check, never blind resend. Publication is not server-idempotent and post plus event is not atomic.

### D-056 / D-080 — References, mentions and places
Below writing, optional tools add # topic, @ user, quote post, opportunity label and place. @ opens up to eight current public candidates (mutual follows first) searchable by name or account number, excluding self, private or inactive users, seed accounts and either-direction blocks. Only an explicit choice binds a UUID; plain names stay text. Publishing notifies newly selected recipients once through a Comments & @ alert; editing adds only new recipients, never backfills. Alerts disappear on read when the post is removed, hidden, private or blocked. Places use the city catalog as an editable final line; no GPS, address or POI service. For legacy event display only, separate one exact embedded catalog line without changing stored text.

### D-081 — Visibility, archive and recycle bin
Ordinary posts are public or visible only to their author. Archive and Delete move posts to the author's Archive or Recycle Bin with content and interactions kept; nothing empties automatically and nothing is permanently deleted. Restore always returns to only-me, with a separate action to publish again. The owner's "…" opens a bottom sheet over Detail; Profile → Published → Manage holds My Posts, Archive and Recycle Bin. State changes are confirmed, sent once with an expected revision and reconciled read-only if the reply is lost. Private posts send no @ alerts; restoring or changing visibility never backfills alerts or refreshes the original publication time. Authors cannot restore moderator-hidden or removed posts. Events keep public publication.

### D-082 — Owned edits
Owned text, tag, cover and media-order edits save atomically with revision checks using immutable owned image candidates. Nothing is overwritten or purged; unknown saves lock the form for read-only reconciliation.

## 7. Post detail and comments

### D-029 / D-038 — Post Detail
A compact fixed bar holds return, author, Follow (Edit for the owner) and Share. Media, title, body with blue hashtags and publication time come before personal hide/restore and the avatar-led comments. A keyboard-aware bottom bar holds comment, like and save. Tapping a photo opens a full-screen fitted viewer with zoom and retry.

### D-041 — Comment references
In comments, @ inserts a public peer's display name as plain text and + quotes a public post as a short title with a validated app link. Comment @ does not notify.

### D-058 — Comment likes, folding and replies
Comments have real like totals, private reversible folding and continuing replies shown as a two-level thread; roots stay chronological with two replies previewed. Long press or More offers Report for others and confirmed Delete for your own comment. Deletion hides the text and removes its alerts. A deleted root with visible replies becomes a non-interactive placeholder and closes the thread to new replies. Moderation records remain restricted. The server checks active actors, visible same-post targets and root ancestry; moderated roots never leak descendants. Replies carry immutable client IDs; unknown outcomes freeze that reply until read-back or an exact retry.

### D-059 / D-060 / D-062 — Saves, sharing and feedback
- Comments can be saved privately; Profile → Saved has Posts and Comments tabs, newest save first, with no public comment-save totals.
- Share (forward arrow) opens an app-owned sheet: recent direct conversations and public-person search with explicit recipient confirmation, and an explicit More for system sharing. WeChat and partner destinations show as pending; never show fake contacts.
- Tapping a replyable comment sets the target and focuses the input. Saved comments and alerts expand, scroll to and briefly highlight the target. If unavailable, explain this on the readable post.
- Routine success shows through the updated control, not a footer message. A pending comment like keeps the confirmed count and heart and only fades the button to 55% until read-back.
- A confirmed report receipt shows one floating notice for 3.2 seconds; uncertain results never show success.

### D-061 — Root comment receipts
The root-comment SELECT policy lets an author read back their just-inserted published root on a published post by an active public author. No other access widens.

## 8. Events

### D-019 — Canonical events
Event facts (time, place, organizer, registration) are stored once in an Event record; an event post references it, and Search reads the same record.

### D-043 — Event groups
Before cancellation the event creator can enable one group and join. Active users join explicitly, without approval or follows. Only active members of a still-published event read history and members; members see names, not private contact fields. Leaving revokes future reads and sends but keeps messages; rejoining restores history until cancellation. Cancellation blocks new joins and re-entry. Existing members keep history and can continue talking. Organizer removal is final for that member. Other members never see reports; the reporter sees their own receipt and the reviewer handles it under D-084. Client state is isolated per account and event and cleared when access is lost or cannot be confirmed. History, members and inbox page at 50; clients revalidate on focus, foreground and every 15 seconds in the foreground. No RSVP, public roster, group media or automatic deletion.

### D-082 — Event time and rescheduling
Event time accepts manual input or a calendar with hour and minute, with timezone and DST checks. A new or changed start must not be in the past. Unless cancelled, the organizer may move an event that has already started to a future time; editing other details may keep the original start. Rescheduling preserves the elapsed duration when an end time exists. After preview and confirmation, the event and its post save together so links keep working. At the end, or start if there is no end, mark registration closed without declaring the event over. Organizer cancellation requires a second confirmation and is final. Keep the published post with an in-app cancellation label, close event links and prevent further schedule changes. No outbound notification.

## 9. People and profile

### D-042 — Company
Company is an optional self-description of up to 120 characters, private by default; the owner may make it public or clear it. It is not verified employment, organization membership or company administration.

### D-049 / D-050 / D-051 — Names and account numbers
Each account gets a server-assigned, unique seven-digit public number (leading zeros kept), separate from the editable, non-unique display name. A blank signup name becomes `xx_<number>`. The UUID stays the identity for keys and authorization; the number is not a credential or login. Numbers cannot be edited yet; custom numbers are an accepted future capability with rules still open. The eight Dev sample personas are named `xx_0000001`–`xx_0000008`; never clean up by nickname, only by the restricted batch manifests in `mobile/content/`.

### D-052 / D-053 / D-060 / D-063 — Profile
Own and public profiles share a compact pale-blue identity area above white content. Profile shows Following, Followers, Received Post Likes and Received Post Saves from others as current aggregates; no follower, liker or saver identities. Private-profile totals are owner-only. Profile has Published and Saved tabs; Saved is owner-only and never shown on public Person pages. Optional role choices (brand founder, cross-border seller, ecommerce operator, content/creator operations, growth/marketing, supply chain/logistics, product/design, service provider, freelancer, newcomer) or free text use `role_title`; they are examples, not credentials. Settings holds account, recovery, about and sign-out.

### D-064 — Profile editing and recent interactions
Edit Profile is a full-height page with Back and Save; tapping the avatar expands photo and preset choices, and field groups expand one at a time. Dirty Back asks before discarding. Messages offers Likes and Saves, New Follows, and Comments and Replies detail pages: anonymous current interactions by others, grouped by target; follows are a count and latest time, not a roster. Direct replies take precedence over post comments, including for the post owner. Each appears once. Refresh while visible. No unread inference or separate browsing history.

### D-076 — Email sign-in pages
Sign-in and Sign-up are full-height pages with clear buttons on email/name and password, masked passwords with a visibility toggle, ASCII keyboard hints on iOS and Chinese error messages. Do not show inactive login buttons.

### D-085 — Registration photo
Sign-up allows a temporary local photo preview alongside the preset. Only the same verified account can upload it, by Save in Edit Profile. Sign-out, account change or restart discards the pending choice. There is no separate first-login setup screen.

## 10. Messaging

### D-037 — Direct chat
Authenticated active users may message discoverable active people without following each other. Opening a chat is read-only; the pair conversation is created on the first confirmed send. Unread state is server-derived and retries are idempotent through client intent tokens. Either-direction blocking stops new messages without erasing history; never reveal who blocked whom.

### D-063 / D-082 — Rich direct messages
Unsent text stays in session memory per account and peer until confirmed text delivery, conversation clearing or sign-out. Direct messages carry text, photos (JPEG, PNG or WebP up to 5 MiB each, confirmed photo batches sent in order) and public post and comment cards. A post card stores only the post ID and shows while the post is visible; a comment card also stores the comment ID and shows only while both are visible. Neither stores a title or body snapshot. Forwarding a received photo creates a new private copy owned by the forwarder. Images live in a private bucket with owner-prefixed immutable files, readable only by participants through 120-second signed links. An uncertain receipt stops the batch and keeps text and remaining photos. Long press offers Quote, Forward, personal Delete and sender Recall within five server-checked minutes; Delete affects only the viewer, Recall masks the original and quotes with a notice, and existing copies cannot be recalled. No physical deletion, automatic cleanup, public friend roster, calls or files. Not end-to-end encrypted. Build 1.0.0(10) has no push; D-086 M4 requires it before public release.

### D-065 — Inbox controls
Messages shows one pinned-first list of all conversations, with no type filter. Left swipe reveals Pin/Unpin and Delete; a full swipe never deletes. Delete names the conversation and asks again; it clears only this account's history up to the last message present when the row was selected and removes the row. It is not recall, blocking or leaving a group and does not affect others. Messages arriving later, including while the confirmation is open, bring the row back. Pins are personal. Paging uses a stable 30-item cursor.

## 11. Safety and accounts

### D-045 / D-059 — Reporting
Users, posts, comments, conversations, groups and individual messages can be reported with a 1–500-character reason. For users, posts and comments, a preset and free text can be used separately or together within that limit. The server derives the reporter and status; retries reuse a fixed request ID. Receipts are visible only to the reporter and reviewers. Reports never notify the author or show public counts. Resolve comment, chat and group receipt labels from the currently visible post title, public peer label or accessible group title. Fall back to a short identifier without including message bodies.

### D-084 — Manual moderation and blocking
Cara reviews reports in the app, grouped by target, aiming to respond within 24 hours. A report hides that item for its reporter. A block filters the blocked person's posts, comments and group messages for the blocker, ends mutual follows and restricts new interactions. The personal block list may show the current avatar and account number of an active public profile unless the block is mutual. This does not reopen profile or post access. Only an explicit administrator decision removes content for everyone or suspends an account; suspended accounts keep access to settings and deletion. For direct and group messages the reviewer sees the reported message and up to five on either side; whole-conversation reports show no chat text, and a whole-group report with no identifiable subject can only be dismissed. Server-side normalized terms reject matching text on write; images get no automated review. One reviewer, no automatic penalties, in-app review only. Public policy URLs, support email, the operational term list and administrator assignment are release prerequisites.

### D-083 — Account deletion
Settings deletes the account after the current password. Posts, owned events and uploaded images are permanently deleted. Comments on surviving posts, direct messages and event-group messages remain under “已注销用户” by default; an explicit option also removes the user's contributions and replies under their root comments. The other participant's direct messages remain readable. Audit and agreement records keep tombstone references.

## 12. Organizations and resources (not a current surface)

### D-018 / D-020 — Organizations and resources
If organizations or providers return, use one canonical Organization model with role-specific profiles; Resources would be a derived view, not a second entity. Never show ratings, verification badges, endorsements or safety claims without an approved process and data.

## Open Decisions

- Sign-in provider order and timing (direction in D-086), SMS/service budget, identity linking, retention beyond D-083, and operator roles beyond D-084's single reviewer.
- Moderation beyond D-084: warnings, automatic penalties, additional reviewers and report retention.
- Future semantic or model-based tagging, learned ranking, long-term weights, broader heat signals, hard-retention operations, other-environment activation and approved QA exclusions. No fabricated heat.

The following are unresolved and must not be treated as approved requirements:

- Provider verification, ratings and recommendation mechanisms.
- Search result grouping and ranking.
- Per-post Local visibility consent, location precision/retention and fallback behavior.
- Mutual connections, follower-list visibility and follow notifications.
- Notification settings and content beyond D-086's first-release push scope, and long-term message retention/deletion.
- Event RSVP and participant visibility.
- Migration or reuse of the old resource-directory data.
- Analytics, the choice of crash-reporting service (D-086 M6 requires crash reporting), administrative tooling beyond D-084, and other third-party services.
- Business model and pricing.
- Numeric success metrics.
- Custom account-number rules: format, frequency, reserved values, reuse/audit and lookup.

When one of these items is resolved, add or rewrite the decision entry and remove the item from this list.
