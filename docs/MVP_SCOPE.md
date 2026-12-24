# MVP Scope

> Engineering collaboration version  
> Version: 0.4 | Last updated: 2026-12-14

## MVP Goal

MVP v1 is the accepted baseline ([archive](releases/MVP_V1_20261015.md)). Current work is bounded Phase 2 discovery and normal-use refinement, not a public release or a claim that every native journey has passed.

Current capabilities include standalone post/event composition and explicit local drafts; guarded profile editing, six ocean avatars and registration previews with verified Profile Save (D-085); post/comment interactions and app-owned sharing; private text/image/post-card chat, unified pinned/clearable conversations and anonymous activity summaries. The detailed boundaries below remain authoritative.

Rules-first tag suggestions, real seven-day topics and qualified Detail views (D-073) are active in Dev and delivered in TestFlight 1.0.0(6). Light-hybrid Recommended with optional account-local topics/Latest (D-075) is locally verified and its exact read-only migration is approved/active in Dev; client1.0.0(7) is delivered to existing TestFlight; phone acceptance remains pending. Following/Local, cards, privacy and the v1 archive are unchanged. No AI provider, ad delivery or expanded tracking is enabled.

Current delivery, activation evidence and carried phone/real-use checks are indexed in [README](README.md); do not infer them from historical preparation notes. New distribution, other-environment activation and retention changes require separate authority.

Validate whether ecommerce professionals will use the product to meet relevant peers, participate in useful conversation, and continue relationships through posts, events, and chat.

The MVP is a focused social community, not an official resource library, marketplace, or full enterprise messaging suite.

## Primary User Journeys

### Browse and participate

1. User opens Home and scans the D-057 trial two-column masonry feed beneath one compact fish / centered Recommended–Following–Local / Search row, without a community-name heading. Each column flows independently; cards show media, title (up to two lines), avatar/name and real likes, without separate excerpts/tags/timestamps. City selection/reselection appears only in Local. Owner may revert to the preceding single-column treatment after review.
   Header taps and horizontal feed swipes select the same views in that order, one adjacent view per swipe and no wraparound. Switching view/city starts its feed at the top; refresh keeps the current feed position. Vertical scrolling, refresh, system-edge gestures, ordinary card/like taps and the city picker are not new navigation targets.
2. User opens a post, sees the author's context, and may comment, save, or start a conversation.

### Publish without classification friction

1. User taps + and chooses Album, Camera or Text for a new post. Photos open editing first; Done confirms the first image and returns all selections to the same composer. Up to nine images can be added without replacing earlier ones, edited individually, removed and reordered by selecting a cover first (D-082). Text opens separate full-height cover-writing and style-selection steps before the final title/body form (D-079); step/system Back preserves the one account-keyed form. The flow starts fresh, not from an unsaved previous tab form (D-055).
2. User writes a post about an experience, question, need, opportunity, or resource, with optional body `#标签` recognized automatically.
3. A title may be omitted; derive it from the opening body text, including subsequent lines if the first is too short, without rewriting the body. No visible topic or independent tag selection is required (D-054); existing required topic storage remains hidden compatibility only.
4. User publishes and the post enters the community feed.

### Manage ordinary posts

- Ordinary-post creation offers Public / Only Me; the owner opens a bottom sheet via Detail → … and finds My Posts, Archive and Recycle Bin via Profile → Published → Manage. Archive/Delete remove content from public areas, retain content/interactions and require confirmation. Restore starts Only Me; no automatic emptying, permanent purge or notification backfill. Events stay public (D-081).
- Private draft choices and uncertain publication references remain private after reload. Single-shot lifecycle writes use revision checks, then read-only reconciliation if uncertain. Hidden/removed moderation states cannot be restored by the author.
- Local flows are verified; exact compatibility-only signed-media004 is approved/active in Dev with preservation and read-only checks. Compatible1.0.0(8) is delivered/owner-confirmed installed; exact005 is now approved/active in Dev with preservation and independent read-only checks. Old public URLs must not be disabled for the installed old client. New interfaces are active-owner-only; no raw owner-state access or physical file/content changes.

### Consolidated phone-feedback refinement (D-082)

- Finish remaining E–K/M ordinary-use feedback before one owner retest. Multi-image publishing/drafts/gallery, free crop, event calendar, Profile masonry and quiet refocus/like feedback are locally complete.
- Owned media editing uses immutable owned uploads and a single revision-checked text/tag/copy/media-order transaction; uncertain saves lock inputs and offer read-only reconciliation. No cloud file overwrite/deletion or durable owned-edit drafts.
- Direct long press adds same-conversation Quote, explicit-recipient Forward, confirmed personal Delete and sender Recall within five server-checked minutes. Delete affects only that viewer; recall masks original content/quotes and leaves a notice. No physical message/file purge, retention deadline or ability to retract obtained/forwarded copies. Incoming-image forwarding makes a new owned private copy; borrowed sender paths are rejected.
- New private hide/recall/context records have no client table grants. Restricted interfaces retain membership, blocks, clear cutoffs and exact send tokens. Raw history/image reads respect hiding/recall; legacy readers mask recalls and filter personal hides. New service is separately gated; no fake local success when absent.
- Retain confirmed content in mounted, account/query-keyed screens on refocus/read failure; cold starts still need network. No persistent private-content cache, background queue or automatic resending. Event-group membership uncertainty remains fail-closed.
- Local checks do not enable Dev permissions or create a new installed version. The consolidated client is delivered inTestFlight8.The owner confirmed8 installed; exact005 plus new media-edit/message-action migrations are approved/active in Dev after atomic commit and independent data/permission/read-role checks. Phone acceptance remains pending. Providers/admin, filters/stickers, voice/emoji/quick replies/calls are deferred; two-account acceptance stays deferred by the owner.

### Meet peers

1. User opens Community.
2. User sees suggested people and upcoming gatherings in one surface.
3. User opens a conversation or an event without navigating multiple directories.

### Chat

1. User starts from a person, post, event, or existing conversation.
2. User exchanges text, picker-confirmed batches of up to nine private images and current public-post/comment cards. Album confirmation begins serialized image sending, without an extra pending-selection step; camera remains one image. Stop on an uncertain receipt, read-check before continuing and never resend confirmed photos. Typed text remains for a separate send (D-082).
3. Event conversations may support lightweight group coordination.

### Create an event

1. User chooses Create Event from + to open its separate full-height composer.
2. User provides name, introduction, time, format and location/link, with up to nine posters and the same cover/edit/remove controls as posts. Keep manual time input alongside a calendar/hour/minute picker; preserve device-timezone/DST validation.
3. The event appears as a community post and in Community discovery.

## In Scope

### Account and identity

- Email sign up/sign in, sign out, and account recovery. D-076 uses an independent full-height login page, clear/visibility controls, Chinese errors and confirmed-session exit after account remount; additional providers and administrator privileges remain deferred.
- Posts, owned events and uploaded images are permanently deleted at account closure. Comments on surviving posts, direct messages and event-group messages are retained under “已注销用户” by default. An explicit option also removes the user’s contributions and replies under their root comments. The other participant’s direct messages remain readable. Settings requires the current password.
- Email-based recovery is reached from Sign-in, with clear invalid/expired-link feedback and no additional primary navigation destination. Cloud email delivery and native callbacks must be verified before release.
- Separate public unique seven-digit account number and editable display name (D-051); blank registration names become server-generated `xx_<number>`, custom names remain independent/non-unique. Preserve leading zeros, internal UUID relationships, existing saved names and blue-fish avatars. Profile/Person show the number separately; operators can use the indexed number to find the stable UUID. Only server allocation is in this slice, not custom-number editing or number-based login. Separately approved migration/backfill is active in SeaXX Dev as of2026-10-15;17 existing users have unique valid numbers with all other data/timestamps/search/security preserved. Local default/custom-name/concurrency checks and actual number reads pass; genuine hosted registration/email/native acceptance is pending. Other environments need their own activation. The eight D-050 seed names remain unchanged with visible fictional disclosures and restricted markers.
- Optional public bio uses the existing `profiles.bio` independently of professional expertise. Edit/clear it in Profile; retain the existing 1,200-character storage bound, canonical Save confirmation and unsaved-change safeguards.
- Optional company self-description (D-042), ≤120 characters, private by default with explicit public opt-in; active public-profile visibility is still required. Atomic profile/company Save, owner-only private reads and public-safe Person display are implemented. SeaXX Dev activation and separately approved QA B Web private/public/clear saves pass on 2026-10-09, including owner/peer/anonymous projection checks; final company is blank/private and other profile fields are unchanged. Account-switch/failure/native acceptance remains pending. Other environments require activation. This does not create verified employment, organizational membership or management authority.
- Optional photo implementation and separately approved SeaXX Dev activation are complete: local preview, explicit Save, default restoration and shared rendering. Separate private storage accepts owned JPEG/PNG/WebP up to 5 MiB; only the current active public-profile photo is publicly readable via short-lived signing, while unreferenced candidates remain owner-only. The canonical-path/versioned-snapshot fix has local component coverage; separately approved post-fix default→QA and QA→default Saves update mounted Web Profile without reload, with shared-page/reload agreement. Cara is currently back to the default fish, other fields/0/0/0 unchanged; both QA files are retained owner-only (owner/peer/anon avatar-row reads 2/0/0). This closes the reproduced basic Web transition, not native acceptance. Photo replacement, actual signed-link expiry, wider failure/native acceptance remain pending. Other environments need activation; retention/cleanup, moderation and metadata-removal policy remain open.
- Public profile with authored content and basic relationship actions.

### Community content

- Post/comment sharing opens the app-owned destination-first sheet, without a content card. The D-082 local update shows actual recent direct conversations, allows bounded public-person search, then explicit recipient confirmation. An independent full-height post selector offers Liked / Saved / My Public Posts (up to30 each), never fabricated browsing history. Shared post/comment IDs are resolved against current visibility on send and read; unavailable content is withheld. WeChat remains pending; system More is a secondary explicit action. Saved posts, saved comments and report receipts remain private.

- Optional # / @ / Quote / Opportunity tools sit below post/event writing, plus a separate optional public city row for ordinary posts. References retain exact public user/post UUIDs through explicit drafts and body-text publication/owned Save; reading opens visibility-checked routes. Untouched links survive edits; changing a token unlinks it. D-080 adds bounded typed-@ candidates and versioned atomic publication/edit with recipient-only in-app alerts; only explicit choices bind identity, mutuals rank first, both blocks/private/inactive/self/trusted samples are excluded. No historical backfill, name/body snapshots, push, polls, compulsory tags or new destination. The private delivery table/paired interfaces are separately owner-approved/active in Dev with preservation and read-only checks; old clients remain non-notifying and new reminder-bound drafts preserve input if service is unavailable. Comment mentions remain unchanged; genuine/native acceptance and new package remain pending.
- Place selection uses the existing bounded city catalog, inserts into the public body, and does not read GPS or change author-region Local matching. No exact addresses, map/POI or structured post location; post-level Local consent/precision/retention remain open.
- Old development binaries missing ImageManipulator are detected before import, with an early update notice and preserved Cancel/original use. Actual phone editing requires later installation of a binary with the module, not a JS reload alone.

- D-055 paints hashtags blue inside the controlled body input, without a second detected-tag line. Reading tags open actual published-tag collections, newest-first (initial 30), with media/author/real-like cards; no keyword fallback or new primary board. D-073 adds a separate real aggregate summary.
- Separate post/event pages replace mode tabs. New or changed event starts cannot be in the past. Until cancellation, owners may reschedule even after the original start or keep that time when editing other details. Hide registration at the event end, or at the start if no end is set, matching the recommendation cutoff. Show a registration cutoff notice and keep online participation available unless cancelled. After a second confirmation, organizer cancellation keeps the marked public post, closes event links and locks the schedule. Keep expired drafts editable. The owner edits the post and schedule together with revision checks. + also owns the account-local Drafts box. Explicit Save Draft persists writing, facts, style, ordered images and their editing originals on this device/browser; no cloud sync, encryption/backup claim or new primary navigation item. Save/Discard/Continue on leaving; unsaved new content does not reappear. Discarding resumed changes retains the last saved copy. Confirm local deletion; album and cloud content remain untouched.
- Save/loading failures preserve previous data; conflicting actions and duplicate requests lock. Saved-draft publication is held before sending, records known uncertain references, and clears that draft only after confirmed success. Unknown references remain for manual checking, not blind repost. This is not server idempotency/atomic Event publication or full uncertain-response recovery. The draft box covers new post/events only, not Profile/chat/comments/owned-post edits; cleared app/browser data may lose it.

- Explicit Home refresh via native pull-down or the existing fish action, retaining loaded posts and the current view/city during the request, with visible failure/retry; no background polling or persistent feed cache.
- Browse, create, edit, comment on, like, save, and report posts.
- D-048 exposes existing likes directly on Home cards, with confirmed state/counts, read-only failure reconciliation and account-aware refocus. D-052 refines Profile into a pale-blue identity header, single top Edit action and a white Published/Saved tabbed masonry grid with the Home media/title/author/real-like hierarchy; D-053 replaces its personal identity-row totals with real social aggregates, retaining collection counts in owner tabs. Saved content is owner-only. Empty fields remain editable without display rows. No fabricated social counts or bottom-spacing change.
- D-084 adds private report receipts, personal hiding, site-wide blocks, manual removal, suspension and restoration. One administrator reviews reports. Context for a reported chat message is bounded to five messages on each side. Whole-chat reports show no messages. Normalized blocked terms apply to text submissions; there is no automatic image moderation or automatic sanction. Local implementation only.
- Lightweight comment @ display-name insertion and public-post title/link references; no @ notifications or comment media uploads in this slice.
- D-058 allows confirmed deletion of one’s own comment. Remove its alerts and replace a deleted root with a closed placeholder while visible replies remain. D-058 adds comment likes/unlikes with real totals, private reversible folding (root folding collapses its thread for that viewer only), and two-level visual replies with continuing addressed replies/expand-collapse. Body tap or Reply selects a target in the existing composer; changing/cancelling a target preserves text. Long press/accessible More opens Reply / Fold or Restore / Report; a direct Fold action is also available. No public dislike total or automatic moderation.
- Comment reports require a reason, private fixed-ID receipt and exact retry/readback, separate from post reporting and personal folding. Replies snapshot ID/body/target, retain input and lock editing while outcome is unknown, and allow read-only checking/exact retries without duplicates. An explicit server permission/target rejection does not permanently lock the draft. Only current mounted-page intent is retained; no durable reply drafts/notifications/comment images/hot sorting or altered Profile received-like totals. D-059 separately adds private saves/system sharing.
- Prepared `202610130001_comment_discussion.sql` adds `reply_to_id`, private like/fold/report tables, restricted RPCs and same-post/root ancestry guards; direct comment SELECT also excludes unpublished/inactive-post or moderated-root descendants. Existing root-comment writes remain compatible, names respect profile visibility, and no existing rows are rewritten. Missing service leaves original comments readable/writeable with honest pending controls. The comment migration is separately approved/active in Dev; other environments and live/native acceptance remain separate.
- Text-first posts with up to nine ordered images or a title image created by the built-in cover tool.
- Generated covers continue below the author bar in Detail with stored style/stable Auto, without an uploaded URL; full title/body remain available. Editing/image-viewing/title-preview modals own their safe-area provider, and title input reserves complete line-height/vertical padding. These owner-reported corrections add no media format/cloud write; phone acceptance stays separate.
- Long-press and drag to reorder images, keeping crops and using the first as cover. D-047 preserves the full selected photo by default, with optional free/preset crop ratios, one-finger movement, two-finger zoom, a free-ratio corner handle, quarter-turn rotation and reset. Accessible ratio/zoom buttons remain as alternatives. Explicit Done applies the adjustment; cancellation/failure preserves the current photo/body. D-057 changes only Home preview geometry; Detail and enlarged previews fit the full stored image. CocoaPods integration and unsigned arm64 iOS build pass on 2026-10-12; phone signing/installation and native editing acceptance remain pending. No filters or album overwrite; explicit local publishing drafts are separately added by D-055.
- Uploaded-image Detail pages all stored photos in order, with a page indicator, per-image failure/retry and full-screen fitting/zoom/reset/close; preserve the underlying reading/comment state. No media download or video playback added.
- D-057 Home trial uses uploaded image proportions from existing media width/height, bounded to 2:3–16:9 to prevent extreme previews. Legacy missing metadata starts square and adapts after image load without moving the card to the other column. Generated covers stay square; Profile now shares the same masonry proportions; Detail galleries keep their own fitting presentation. D-046 text covers offer white paper, warm note, collage and pool-blue choices, stable Auto and enlarged preview; optional independent plain cover copy (up to80 Unicode characters) has its own writing step, followed by style preview and the final publishing form, and falls back to the title when blank. Explicit drafts preserve it; all post surfaces reuse it, with an atomic owner text/tag/copy edit path (D-079). Its exact nullable-field/capability/edit migration is owner-approved and active in Dev with preservation/read checks; missing service preserves inputs and blocks custom-copy submission. Selected-style schema/capability is activated in SeaXX Dev on 2026-10-12, with actual selected-style publication still pending acceptance; Auto/photography remain backward compatible. No AI artwork or bitmap export added.
- Publishing serializes at most nine image uploads and saves ordered metadata before publication. Existing one-image drafts/posts remain compatible. The model retains future one-video/poster fields; video upload/playback, filters and stickers remain deferred, without inactive controls.
- Image selection rejects unsupported metadata/oversized files without replacing the current choice. Publication reads and checks local bytes before creating a draft, using the existing 100 MiB Storage bound and JPEG/PNG/WebP/HEIC/HEIF types; byte-recognized MIME/extension replaces filename/default assumptions. This does not add compression, full decoding/moderation or repair uncertain uploads/drafts.
- Needs, collaboration requests, and resource offers may be expressed in ordinary posts.
- Optional body `#招聘` / `#寻求合作` in ordinary-post creation and owned editing (D-044/D-054), including business representatives posting as users. Either/both/neither may be written within the shared five-tag limit; existing hashtags and Search provide discovery, not a new board, application flow or verified employer identity.
- No topic selector, inferred topic hints, separate tag input or dedicated intent row. Body hashtags become canonical tag associations on explicit publication/save; URL/code fragments are excluded. Existing five-label/1–30-character limits are validated, not silently truncated. `#其它` is an ordinary optional tag.
- Owned editing brings old associated tags into the local body without writing on open; confirmed loading precedes Save, and changed text/tags save atomically. Preserve the original internal topic and retained inactive tag IDs. D-073 supplies optional rules-first tag suggestions and real topic aggregates without changing retained associations.
- Source-first + menu (Album/Camera/Text/Create Event/Drafts), basic photo editor → Next → standalone composer, compact thumbnail/+ context/removal controls and preview-only cover styles. Event posters reuse existing media limits/preflight/storage. Cancellation/failure/account isolation preserve safeguards. Native camera requires explicit permission; Web camera is unavailable. No reference-only music/live/filter/poll tools, cloud activation or native operation added.
- Recommended, Local and Following; no separate Latest tab. D-075 adds reversible light-hybrid Recommended with optional Settings topics/Latest; Following/Local remain chronological. New read-only migration is active in Dev; package pending.
- Local uses a searchable small city catalog with canonical Chinese/English aliases, matching public authors without GPS. Its region information bar opens the full-height city page (D-077); cancellation preserves the chosen city, and account changes reset the memory-only selection. Per-account reversible post hiding affects Home only. Future per-post local visibility/location is deferred, not implemented consent behavior.
- D-057 Home-only reversible two-column trial: neutral white cards, media/title/avatar/name/real like totals; no separate body excerpt, tag line or timestamps. Body hashtags and references remain available in Detail and search; topic and other content lists retain their existing layout.

### People and relationships

- Suggested people and profile discovery.
- One-way follow and Following feed are implemented MVP. D-053 adds real following/follower/received-like aggregate totals to Profile/visible Person, with private target totals owner-only and likes limited to published authored posts. Existing raw-edge/liker privacy remains; names/rosters, mutual connections and follow notifications are not added. Its aggregate service was separately approved/activated in Dev on 2026-10-14 alongside D-060's separate received-post-save totals.
- Clear entry into direct chat.
- Contextual Follow/Following beside Chat on public Person completes the existing relationship journey, without requiring a published post. Self-follow is hidden, guests enter Sign-in, uncertain outcomes require a read before another toggle, and account/target changes clear old state. This uses the activated D-039 service independently of the aggregate read service.

### Messaging

- D-065 adds left-swipe/More Pin, Unpin and two-step personal Delete to direct and event-group inbox rows. Unified30-item paging places pins first across types, without an All/Direct/Groups filter strip per owner refinement; interaction shortcuts remain. Clearing is an actor-private monotonic message boundary, not recall/physical erasure or leaving; newer arrivals remain and make the conversation reappear. Server reads/raw RLS, unread and local caches respect the boundary. Failure/uncertainty has read-only reconciliation, no automatic delete retries. Exact Dev activation is separately approved/complete with existing rows preserved and zero real preference operations; actual native use and other-environment activation stay separate. Long-term server/media/backup retention remains open.

- Conversation list.
- Unsent text stays in account- and peer-scoped memory until delivery, clear or logout. One-to-one text, picker-confirmed batches of up to nine private images and current public-post/comment cards; quote/forward/personal-delete/five-minute recall are locally prepared under D-082. Posts/recipients require explicit selection and Send. No event-group media, calls or files.
- Authenticated active users may initiate direct chat with discoverable active peers without mutual follows; reporting/blocking accompany it. One-way follows do not change chat eligibility; future mutual connections remain open.
- Lightweight event group conversation (D-043): organizer explicitly enables one group per published event; active users explicitly join, no follows/approval. Member-only history/names; leave revokes access, rejoin restores history until cancellation, organizer removal prevents self-rejoin. Reporting and real unread state; blocked group messages display a placeholder. SeaXX Dev activation, QA event discovery and basic two-account Web exchange/automatic synchronization/unread/reload/leave-rejoin/report privacy/removal permissions pass on 2026-10-09. One QA group retains two texts, one submitted report and B-active/C-removed member rows. Exclusive Realtime transport, native/weak-network/concurrency and wider transition acceptance remain pending; other environments require activation. No RSVP, public participant roster, push, complex roles or retention policy.
- Unread state and basic safety/reporting affordances.

The direct-text client and checked-in messaging migration now replace local chat fixtures. The migration was approved and applied to SeaXX Dev on 2026-10-08; hosted RLS/grants/publication and client empty-state reads pass. Other environments require activation; missing configuration shows an honest unavailable state, not fake delivery. Hosted two-account realtime/persistence/unread/safety and native acceptance remain pending. Notification, retention and wider privacy rules are not settled by this implementation.

### Events

- User-created online, in-person, or hybrid events.
- Event time, location or link, organizer, and description.
- Event discovery through Community, feed posts, and search.

### Search

- Compact header entry rather than a bottom-navigation destination.
- Search posts, people, and events on a full-height page (D-078): All shows two-column posts, with separate People and Events. Posts' relevance/latest/time/media options are locally implemented; the exact two-function read-only migration is owner-approved and active in Dev, with preservation/read checks passed. Current choices evolve with supported post types, updating options/server conditions/compatibility together. Retain keyword/scope/options on detail return, memory-only history and independent topics. Never drop selected filters on error or imply total matches from a30-result cap.
- Entry shows in-memory account-isolated history (eight recent terms, confirmed clear), D-073 real seven-day topics and editorial prompts. Explicit submission precedes result filters; no cloud search-history persistence or fabricated hot/personalized ranking.
- Simple filters; advanced ranking is not required.

### Personal area

- Edit profile.
- View published posts and private saved posts/comments, with distinct collection sub-tabs.
- View lightweight social/account activity.

## Required Product Surfaces

- Home;
- Community;
- Publish post / publish event;
- Messages;
- Chat detail;
- Search;
- Post detail;
- Person profile;
- Event detail or event post;
- Profile / personal area;
- Authentication and basic account states.

## Out of Scope

- official editorial guides or a platform-maintained provider directory;
- marketplace payments, escrow, booking, or transaction guarantees;
- points, levels, badges, streaks, or complex gamification;
- live streaming or audio rooms;
- complex group roles, permissions, subchannels, or enterprise administration;
- advanced recommendation algorithms;
- provider ratings, verification, endorsements, or safety guarantees;
- a desktop-first experience.

## MVP Validation

- Does Home immediately feel like an active ecommerce community?
- Can users publish without being blocked by classification decisions?
- Does Community help users discover relevant people and gatherings?
- Do people move from public content into useful conversations?
- Can users create and understand an event with minimal fields?
- Are the five primary destinations easy to distinguish?

Numeric acquisition, retention, contribution, and conversation targets remain open decisions.

## Launch Supply Assumption

The founding team will invite its existing industry network to seed authentic profiles, posts, conversations, and gatherings. The team may participate and surface useful discussions, but the product should not depend on continuous official resource or teaching-content production.

## Definition of MVP Complete

The MVP is functionally complete when the primary journeys above work end to end with account, loading, empty, error, moderation, and basic safety states. A clickable chat prototype alone does not satisfy release readiness; production messaging requires persistent storage, access control, realtime behavior, blocking/reporting, and notification decisions.

Under the owner's 2026-10-09 D-036 refinement, begin ordinary-use owner trial and focused finishing now; exhaustive rare-case testing is deferred, not passed. Preserve basic permission/privacy checks and fix reproducible blocking defects. Full native core-journey acceptance still needs evidence; trial does not itself certify functional completion. Public release has separate operational/configuration preparation; unresolved policies remain unresolved.
