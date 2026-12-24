# Information Architecture

> Engineering collaboration version  
> Version: 0.5 | Last updated: 2026-12-14

Sign-up preselects one of six avatars and supports a local photo preview. After verification and sign-in, tap the avatar in Profile to review and explicitly save the photo (D-085). There is no first-login avatar route.

## Navigation Model

D-081 opens the owner’s bottom sheet from Detail → … (`/post/[id]/manage`). Profile → Published → Manage opens one list with three sections (`/my-posts?section=active|archived|trashed`). The composer uses a compact visibility row and a separate two-choice sheet; events stay public. Management confirms visibility/archive/trash changes; restore starts Only Me. Lists are account-keyed, current-state checked and cursor-paged by30; failed reads/reconciliation never resend a state change. Nonpublic owner Detail retains content but removes share, comments, qualified views and public interaction controls. Private drafts preserve their range/receipts. Local flows are checked; signed-image compatibility004 is approved/active in Dev with preservation/read-only verification. Compatible1.0.0(8) is delivered; the owner confirmed8 installed and exact private-bucket/management005 plus D-082 services are now approved/active in Dev with preservation/read-only checks; phone retest remains pending.

D-073 adds no primary destination: optional tag suggestions stay below Post/Event/owned-edit writing; active-prefix lookup uses existing tags. Search entry owns a seven-day real-topic list, linking to `/topic/[label]` with a separate summary and newest-first posts. Detail has a quiet view-total line, no viewer roster. Optional statistics never block Search/reading/publishing. Missing metrics are unavailable, not zero. D-075 changes only Recommended's ordering: bounded hybrid retrieval/ranking and diversity/exploration; Settings owns a collapsed recommendation-preference panel (optional up to five active topics, Hybrid/Latest, device/account-isolated). No new route, header, AI chat or ad placement. Exact Dev read-only migration is approved/active with preservation checks; compatible1.0.0(7) is delivered, phone acceptance pending.

D-070 confirms SeaXX as the product name and the blue/yellow/ribbon-fish brand. Keep all five destinations, Home refresh meaning, functional icons, upload ownership and D-069 input behavior. Install/Home use the reference fish; D-071 provides six selectable ocean avatars for users, without changing existing photos. No backend identity or deep-link scheme changes.

D-064 adds Profile → `/profile-edit` as an independent full-height editor: fixed Back/title/Save, keyboard-aware scrolling fields, no underlying content tabs/bottom navigation. Guard dirty Back/gesture/Web close; confirmed Save returns/refocuses Profile. Published quantity aligns; Saved uses adjacent lock/accessibility hint. Messages' upper three shortcuts open `/activity/[category]` (Likes/Saves, New Follows, Comments & @), with existing conversations below. Anonymous current groupings and visible comments page30 and open source posts; no exact comment anchor, roster, unread badge/archive or push. D-080 adds current recipient-only post mentions to the third entry via separately gated versioned APIs, approved/active in Dev with preservation/read-only checks; client1.0.0(7) is delivered; native acceptance remains pending. The old owner-scoped read interfaces remain unchanged.

D-063 retains Profile → Settings, compact blue identity above white content, self-declared preset/custom roles, bio and public-safe company context. Person never shows Saved; Community cards show avatar/name/role/region only. Messages remains unified, with no type filters or invented notification counters. Chat More reflects read-confirmed mutual/one-way/other/unknown relation and existing safety actions. D-082 changes Album to picker-confirmed batches and adds separate full-height post/recipient selectors. Long-press message actions expose Quote/Forward/personal Delete/five-minute Recall after new service activation. No new primary destination, mutual send gate, group media, calls/files, public friend roster or partner SDK.

D-062 keeps app-owned sharing destination-first without a content card. D-082 locally fills its upper shortcut row from actual recent direct conversations; selection opens a full-height recipient confirmation, while WeChat remains visibly pending and system More remains explicit. Comment references open the source thread/current addressed reply. Reports briefly float confirmation; routine successes do not add footer rows. Confirmed content remains in mounted account/query-scoped screens through refocus/read failure, without persistent private cache or weaker group-membership checks.

D-061 retains existing routes and root-comment writing. Comment More has a selected-comment preview and grouped actions; Share follows D-062's destination-first layout without a content card. The root-receipt policy repair changes no route or read-before-deliberate-retry safeguard.

The mobile app has five primary destinations:

| Destination | Primary job | Typical content |
| --- | --- | --- |
| Home | See and join current conversation | Recommended, manually selected local, and followed posts |
| Community | Meet people and find gatherings | Suggested peers and upcoming events |
| Publish action | Contribute with minimal friction | Source sheet → standalone post/event composer or local drafts |
| Messages | Continue relationships | Direct and event conversations |
| Profile | Identity and personal activity | Profile, posts, saves, and connections |

Global search is available through compact header actions. It does not occupy a bottom-navigation destination.

Within Home only, horizontal feed swipes mirror the centered Recommended → Following → Local header. Left goes to the next view, right to the previous; the outer views do not wrap. Existing guest Following and city-selection gates are unchanged. The city chooser sits outside the swipe surface; bottom navigation and other screens do not gain swipe destinations.

D-057 trials two independent masonry columns inside that same Home scroll surface. Each compact card contains image → bounded title → avatar/name and real likes. Source image proportions determine preview height (2:3–16:9 bounds); generated compositions stay square. Assign posts to the estimated shorter column in existing feed order, with no synchronized row heights, new ranking, schema or mutation. Missing image dimensions may refine the current card after load but never reshuffle columns. Existing full cards remain on topic collections; Search and Profile reuse these columns; Detail and publishing keep task-specific media layouts. Owner review may restore the previous single column.

Each other global action has one primary owner in navigation: Publish owns creation, Messages owns the conversation inbox, and Profile owns account management. Other screens may expose object-specific actions, such as messaging a particular person or commenting on a particular post, but should not repeat generic shortcuts to those destinations.

Primary destinations keep the persistent bottom navigation. Secondary routes use one compact, screen-owned top bar with a clear return action and no duplicate system header. Search, Chat, Post Detail, Edit, Sign-in, and legacy Resource Detail are full-height mobile task surfaces; fixed search or composer controls remain outside their independently scrolling content region.

## Core Entities

### Post

A flexible community contribution. It may communicate an experience, question, need, collaboration opportunity, resource offer, or event. The database may retain internal types for migration compatibility, but the interface must not force users through a large classification tree.

Common information: author, optional title, body, an ordered media collection, derived cover presentation, optional topic/tags, created time, comment/save state, and optional event reference. Media items may be images or one video with a poster frame; the first item provides the feed preview.

### Person

D-060 adds Received Post Saves as a fourth independent identity aggregate and actual save totals to the Detail star. The profile counts saves by other users across published authored posts. Self-saves remain in Saved and count on the post. No saver identities or incoming raw rows are exposed; private-profile totals are owner-only. Unknown/error/missing service is not zero. D-053 likes remain post-only. Both aggregates and expanded comments were separately approved/activated in Dev on 2026-10-14; earlier pending descriptions below are historical, and other environments require activation. Actual write/native acceptance remains separate.

The owner's Profile follows D-052's familiar social layout: one top-right Edit, avatar/name/number/context, D-053's Following/Followers/Received Likes aggregates and introduction, then Published/Saved content tabs and two independent masonry columns reusing Home media/title/author/real-like hierarchy. Only the selected collection is shown; private Saved is labeled and remains owner-only, not added to public Person. Published/Saved collection counts stay on their owner-only tabs. No placeholder history/group/QR/share destinations are introduced. Existing editing/unsaved safeguards remain in place.

D-053 replaces identity-row personal quantities with real `关注 / 粉丝 / 获赞`, extended by D-060's separate `被收藏`. These are non-roster labels, not inert navigation buttons. Count current follow edges and interactions on published authored posts; personal collection quantities remain owner-only and saves do not become likes. Public totals require an active public target; private active totals are owner-only. Focused account/target reads refresh on return; unknown/error/missing service is not zero. Follow actions remain operational with no roster route. Dev aggregate activation/readonly checks pass on 2026-10-14 after explicit approval; actual new-write/native acceptance remains separate.

Public Person also provides a contextual Follow/Following action beside Chat, including people with no posts. Self-follow is omitted and guests enter Sign-in. Exact actor/target reads are independent of post or aggregate availability; confirm writes before changing the label and refresh aggregates after confirmation. Duplicate/uncertain writes and account/target isolation retain the existing D-039 boundaries. No follower-list route or additional primary destination is created.

Display name, separate public account number, avatar, role/company context, region, short bio, authored posts, event participation, and relationship actions. D-051 assigns each new member a unique seven-digit string on the server; a blank name becomes `xx_<number>`. Names can be changed independently and may repeat. Profile/Person show a quiet `账号号码：0000001` line, never an editable field in this slice. The indexed number supports operator lookup; immutable UUIDs still anchor authorization and all relationships. The number is neither a credential nor a new login method. Future custom-number format/frequency/reuse rules remain open. Existing chosen names and fish avatars stay; the eight D-050 seed names/bio/post disclosures remain. Migration/backfill was separately approved/activated in Dev on2026-10-15, with17 unique valid existing numbers and preserved other data/permissions. Actual owner/public number reads pass; real signup/email/native acceptance stays pending, other environments need activation.

Company context is optional self-description (D-042). Profile owns name/public-opt-in editing and atomically saves it with identity; Person renders only the authorized projection with a self-declared label. No company creation, organization-membership permission or verification badge is implied, and private names are not added to search projections. SeaXX Dev activation/read-only editing-entry checks pass on 2026-10-09; actual Save acceptance remains pending. Missing service in other environments disables only company editing.

The public Person route is shared by Community person cards, post-author taps, and People search results. It shows public professional context, published posts and a contextual Chat action for other users. Guests are directed to Sign-in; self-chat is omitted. Private account data and saved posts belong exclusively to Profile; Post Detail offers the D-039 one-way Follow action with real persistence and no self-follow. It does not imply mutual friendship or public follower lists.

### Conversation and Message

D-065 Messages replaces the separated type sections with one owner-derived, pinned-first30-row conversation list. The owner's follow-up removes All/Direct/Groups filters from both current and fallback screens; interaction shortcuts remain above conversations. Left swipe reveals Pin/Unpin/Delete; More and long press provide alternatives, and only one row expands. Delete opens a named confirmation with Keep Chat as the primary action. Confirmed clearing removes that row and suppresses the actor's old history/preview/unread only, without blocking, recall, physical erasure or group exit. The latest displayed sequence is the fixed cutoff; arrivals beyond it remain visible. Direct/group snapshots, old reader compatibility, raw RLS and mounted cache merges share that boundary. Missing capability retains the legacy inbox, not simulated local deletion; errors/uncertainty use read-only checks. No new primary route or media format.

A conversation has participants and may optionally belong to an event. Messages belong to one conversation and one sender. Production design must include membership checks, unread state, blocking/reporting boundaries, and retention decisions.

Direct chat does not require mutual follows (D-037). Person → Chat opens a read-only peer preview or existing pair conversation; first sending creates that pair atomically. Inbox rows, text/history and unread state come from private server records, never local message fixtures. Messages re-query on focus/foreground/realtime reconnect; loaded chats catch up missing messages and page older history. Only visible message rows acknowledge read state; failed acknowledgment exposes Retry. Pending sends retain immutable intent tokens/body for deliberate retry or server-read confirmation; cancelling a local retry is explicitly not message recall. Chat More contains block/unblock confirmation and conversation reporting, with server-side membership and block checks. The migration was approved and applied to SeaXX Dev on 2026-10-08; empty inbox/new-chat reads pass without creating records. Two-account/live/native acceptance remains pending; missing service in other environments shows an unavailable/retry state. Push, retention, follow semantics and activity groups are not implemented by this direct-only slice.

### Event

Event posts expose one contextual Activity discussion entry to `/event-chat/[id]`; opening it is read-only. The organizer explicitly confirms enablement; other active users explicitly join. Member-only conversation contains paged text/history, visible-message unread acknowledgment, member list, reporting, confirmed leave and organizer removal. Joined groups appear alongside direct conversations in the unified Messages list; no new primary destination or generic duplicate entry is added. Missing migration is explicit. See D-043 for membership and shared-group blocking boundaries. SeaXX Dev activation/read-only empty-inbox/unopened-event checks pass on 2026-10-09 without creating groups; real two-account/native acceptance remains pending.

Title, description, organizer, start time, format, location or online link, participants, and an optional event conversation. An event also has a feed representation so it can be discovered like other community content.

The event footer keeps discussion reachable alongside registration. Show the cutoff or cancellation state explicitly. Cancelled events retain the post and existing member chat, with no new admissions, event edits or external actions. Community and Event search open the same newest published event post when one exists; discovery never selects an organizer's draft. Event search without a public post retains the factual legacy detail. Event posts read time/place and online/registration URLs from the canonical Event. External links show their destination domain, deduplicate identical URLs, and accept HTTP(S) only; opening them does not create an in-app RSVP or imply endorsement.

### Topic / Tag

Optional body-authored discovery metadata; internal topics are hidden compatibility, not mandatory boards. D-055 reading taps open actual-tag collections, while all content remains available through global Search.

Recruitment and collaboration requests remain ordinary posts (D-044/D-054). Optional body `#招聘` / `#寻求合作` reuse canonical tags, the five-tag limit, owned-edit readback and tag-based Search. Explicit intent labels lead the existing hashtag line; no separate shortcut row, entity, enterprise identity or navigation destination is introduced.

### Organization / Resource

Existing organization and resource data remains available for migration compatibility and search, but no official Resources destination is required. People may describe services or resources through their identity and posts.

## Top-Level Screen Map

```text
App
├── Home
│   ├── Community feed
│   └── Post detail
├── Community
│   ├── Suggested people
│   └── Upcoming events
├── Publish
│   ├── General post
│   ├── Event (separate composer, optional poster)
│   └── Explicit local drafts
├── Messages
│   ├── Conversation list
│   └── Chat detail
└── Profile
    ├── Identity
    ├── Published / saved content
    └── Connections
```

Search is a shared route for posts, people, and events. Resource and organization details may remain reachable from legacy content and search without holding a primary navigation slot.

Account recovery belongs to Sign-in, reached from Profile: Forgot Password collects the registered email, then the recovery email opens Reset Password. Both are compact secondary task surfaces, not new primary destinations. A direct reset-page visit does not enable password updates; the recovery callback is validated with Supabase, and the client removes callback credentials from the Web URL. Production redirect/SMTP settings and native device handling require separate verification.

Sign-in/Sign-up is a full-height pushed route, not a modal sheet (D-076). It validates email and registration nickname before Auth, preserving password whitespace. A synchronous single-flight guard snapshots the submitted mode/fields; pending inputs, clear/visibility controls, mode changes, recovery access and the screen-owned return action are locked. Failures retain inputs and show Chinese Auth feedback. Account-keyed publishing isolation may remount the route: confirmed sessions exit once, and bootstrap/handoff never paints another usable login form. Unmounted responses do not navigate. This is not server idempotency or native/weak-network acceptance. Sign-out retains the existing SDK default global scope; do not silently change it or test it without accounting for other signed-in devices.

Owned-post editing adds a single media strip with contextual controls above title/body, with no topic/tag selector (D-054/D-082). Load existing associations by stable IDs, including inactive saved values; append only missing labels as editable body hashtags locally, without saving on open. Anchor Save below the scrolling editor, showing Done during body entry. Confirm metadata loading before enabling Save to prevent accidental loss. Body tags are authoritative on explicit Save; retain the saved internal topic and unchanged inactive IDs. Retained inactive values are not offered on other posts. Changed text/tags save atomically through owner-scoped functions. When the separately gated media service is available, media order/text/tags/cover copy save together under a revision check; upload candidates remain immutable and unknown outcomes use read-only confirmation. Existing text-only paths remain available when media service is absent. The custom-tag migration was activated in Dev on 2026-10-07; other environments require it. New body-authored live write-to-search validation remains pending.

Leaving an owned-post editor with unsaved changes opens a compact confirmation, with Continue Editing as the primary action. Cancelling preserves the form; confirming resumes the attempted navigation. Unchanged inputs do not prompt, and navigation is held during a save request. Web refresh/close uses the browser's supported unsaved-change warning. No automatic or durable draft storage is introduced.

Profile editing now opens its own secondary route (D-064), without the saved identity/feed or primary tab bar below it. The initial account-scoped read must succeed before Save; errors offer Retry, never an empty replacement save. The form retains inputs across focus, confirms dirty Back/gesture/Web close and blocks conflicting actions while saving/picking. Save commits only the returned matching-owner canonical profile, then returns to Profile for a fresh read. Settings separately owns confirmed Sign Out and checks returned Auth errors. No durable profile draft.

The separate editor's avatar row previews a single selected photo locally; choosing/cancelling is not an upload or profile change. Save uploads a new immutable owned candidate, then confirms the profile path; an already confirmed upload is reused after profile-update failure. Default restoration clears the saved path only after Save. Selection/path changes participate in dirty warnings and submission locks. Missing avatar capability disables photo selection with an honest pending-activation message, without disabling text editing. Shared avatars refresh on focus through a bounded viewer/profile-keyed cache, invalidate after confirmed Save/account changes and fall back to the fish on failure. No client cleanup of uncertain or previous uploads is performed.

The saved Profile identity supplies its canonical avatar path, including an explicit empty default. Shared rendering subscribes to a versioned cache snapshot and gates reads on current focus. The render key includes viewer, person, confirmed path and generation so an invalidated/previous-account image cannot remain visible while a new read is pending; effect cleanup ignores old responses. Local component coverage and separately approved hosted default→QA and QA→default Saves now pass mounted Web rendering without reload, plus subsequent shared-page/reload checks. Native transitions, replacement and wider failure acceptance remain separate.

Auth bootstrap ignores its persisted-session result if a newer Auth event has arrived or the provider has disposed. This prevents an old initial read from overriding sign-out/account changes; it does not change session scope or replace actual account-switch/native acceptance.

Avatar storage was separately approved and activated in SeaXX Dev on 2026-10-09. The independent editor enables Select Photo after its authenticated capability read; no upload or Profile Save was submitted during activation. Other environments still require the migration. Configuration/entry checks are not acceptance of actual upload, shared rendering or native crop/keyboard behavior.

Existing content lists, public details, and Search re-query when their screen regains focus, including return from publishing or owned editing. Detail comments and the current account's saved status refresh on return too. Responses from a previous focus are ignored after blur or unmount; this is not realtime subscription or background polling. Profile refreshes saved profile, counts and collections on return. The independent editor loads once/retries explicitly and does not overwrite unsaved fields on refocus; confirmed Save or deliberate discard returns to the refreshed Profile.

## Feed Model

Detail media includes generated title covers, not only image URLs: show the same saved style/stable Auto in a square below the author bar, then retain complete title/body. Known photo/video items without URLs do not become invented covers. Editing, full-photo viewing and title-preview modals own their safe-area provider, independently of underlying-screen geometry; navigation/bottom composer spacing stays unchanged.

Home supports explicit same-view refresh through native pull-to-refresh or its existing fish mark. Keep the loaded posts and selected view/city during this read; show a truthful retry state on failure. Reads are single-flight within the current focus/query, and disposed responses are ignored. No extra top-bar row, automatic polling or persistent cache is introduced.

Home card hearts directly like/unlike using the existing desired-state RPC (D-048), separate from image/detail and author/person navigation. Batch current-account selection/totals on focus; confirm after writing and reconcile by reading after failures before deliberate retry. Guest taps open Sign-in. No liker list or optimistic success.

Home is the only general post feed. Recommended, Following and Local are clickable/swipeable views, not boards; Latest is not a header tab. One compact row places the fish mark left, the three underline tabs centered and Search right, without a community-name label or second permanent navigation row. Only Local adds a city-selection/reselection context row. D-057 masonry cards follow. Local matches a manual region to active public authors, Following uses authenticated one-way follows; both retain their order. All Home views omit the acting account's hidden posts. D-075 Recommended preserves server-ranked IDs after visibility checks, without re-sorting by date; missing RPC or explicitly selected Latest uses the existing chronological path, real errors retain failure/retry. No GPS, learned model or automatic preference inference. Community remains focused on people and gatherings.

Feed cards adapt to the post's first media item: photo posts show the first photo and the title below; video posts show the poster frame with play/duration treatment; generated-title-image posts retain the saved cover and the same bounded title treatment as other Home cards. A multi-image post adds a compact count indicator.

Post Detail integrates return, author/avatar, Follow or owned Edit, and app-owned Share in one fixed bar. Media/title/body, blue inline hashtags, publication/update time and personal hide/restore precede avatar-led comments. A keyboard-aware bottom bar combines comment input with like/save/comment access, prioritizing Send while writing. Share uses text and the installed-app deep link, not an invented website. D-058 adds the specifically approved comment controls below. Post hiding affects Home, not Search/saved/direct-link access, and can be restored in Detail.

### Comment discussion (D-058)

D-059 extends that same menu with Share and Save/Unsave. Share opens the app-owned destination sheet with comment text and original post app link; system sharing requires a separate choice. Opening it does not send to a recipient and no comment anchor is promised. Profile → Saved adds Posts/Comments sub-tabs, private to the owner, with 50-item cursor pages/source-post navigation/confirmed unsave. Public Person has no saved collection; unavailable/moderated content is excluded, names honor visibility and public metrics remain post-only. Missing service shows pending; returning re-reads and account disposal removes old private rows. The expanded migration is approved/active in Dev; other environments need separate activation.

Report panels now explicitly collect records only; evaluation comes later. No automatic punishment or implied current staffed review. This copy also covers existing direct/group report confirmations without changing their RPCs or stored status records.

Keep roots chronological and show their replies indented once, initially two with Expand/Collapse. `parent_id` is the root and `reply_to_id` is the actual addressed comment; continuing replies keep this two-level display. Comments retain author/avatar, optional post-author badge, body/date, Reply, confirmed heart/count, private Fold and accessible More. Long press and More share a menu with confirmed deletion for one’s own comment. Preserve visible replies under a closed deleted-root placeholder. Alerts and saves open the matching thread and briefly highlight the target. Report is not a permanent row action and opening a sheet is read-only. Folding a root hides its branch only for that account; restoring keeps replies/expansion. No public downvote, liker roster, popularity ordering or notifications.

Reply targets use stable IDs and a quiet composer context line; Cancel/change preserves text. Uncertain sends retain the same immutable intent and offer read-only result checking or exact retry, disabling target/text/tools changes until confirmed. A definitive server permission rejection leaves the text editable/cancellable. Successful replies append only the canonical returned row; account/post remounts isolate pending state. Root-comment persistence remains the prior path; reply idempotence is not a promise about old root comments, durable drafts or initial app restart recovery.

Comment reports use their own private table/RPC and the existing guarded reason/receipt form. Keep each opened comment's form mounted within this post/account so closing or switching report targets does not silently replace an uncertain ID. Visibility and same-post/root checks apply to public RPCs and raw comment reads, preventing moderated root descendants from leaking through legacy queries. Private profile names are omitted for other viewers. Comment migrations are approved/active in Dev; other environments need separate approval. No existing comments are backfilled or rewritten. Profile's received-like aggregate remains post-only under D-053.

Post Detail pages ordered photos with a current-page badge; each photo opens a screen-filling viewer without navigating away from the post. Show the complete stored image with contain fitting, 1–3× zoom buttons, two-axis scrolling, reset/close and loading/error/retry. Close retains the underlying comment draft and reading position; reopen fits the image again. Generated title covers and video previews do not receive this image action. No download or video playback is added.

### Lightweight comment references

D-060 routes post/selected-comment Share to an app-owned bottom sheet with selectable content/original installed-app link. Explicit More may open system sharing after app-Modal dismissal. D-082 adds actual recent conversations and an explicit recipient-confirmation page; WeChat remains pending, without a public friend roster. Body tap sets a reply target/focus; long press/More retains the menu. Submission requires confirmed target/service even while a selection-only reply draft is available before activation.

Post reporting is a contextual secondary panel beside publication metadata, separate from personal hiding (D-045/D-059), not a new navigation destination. It requires sign-in, explicit reason/Submit and a matching server receipt. Same-page closing retains local input/receipt; account/post disposal clears it. Uncertain results allow read checking or exact manual retry, never implicit resubmission. Missing service disables submission. Current collection is private to reporter/authorized operators, with future evaluation deferred; no promised review, automatic penalty or author-visible reason.

While writing a comment, @ opens a bounded public-peer selector and + offers public-post references. Selection inserts display-name text or a short title plus validated installed-app link at the cursor without sending. Stored reference links open Post Detail, subject to current public visibility; mentions do not create notifications. Image/camera/group/place tools remain explicitly unavailable. Keep modal close/refocus and the existing draft/uncertain-result safeguards distinct from actual submission.

## Publishing Model

D-056 adds optional # / @ / Quote / Opportunity tools below post/event writing. # inserts at the cursor; @ chooses a public user by stable UUID; Quote chooses a published post; Opportunity inserts editable #招聘/#寻求合作. Restricted app references serialize into existing body text only on explicit publication/owned Save and render blue links to visibility-checked Person/Post routes. Drafts retain visible ranges/IDs, untouched references survive owned editing, and changed token text loses its link. Manual @ is not name-resolved and sends no notification. Comments remain the separate D-041 plain-name slice.

Choose Place searches the existing city catalog and shows a removable city row outside the body, encoded as a trailing city line for compatibility. No GPS/IP, precise address, POI, structured location, Local consent or change to author-region filtering. Canonical Event place fields remain distinct facts. Old native builds missing image processing get an early nonthrowing capability notice, unavailable transforms disabled and Cancel/original retained; real phone transformation still needs the updated binary.

The navigation + opens Album / Camera / Text / Create Event / Drafts (D-054/D-055). Album permits up to nine selected photos; the first/captured photo opens editing before the standalone Post page; Create Event opens a separate similar secondary page accepting up to nine posters and manual/calendar time input. There are no post/event mode tabs or persistent bottom navigation inside composers. Contextual media actions offer Album/Camera, with explicit removal that never deletes album/cloud media. Cancellation/failure/account disposal protect prior content. Text enters directly; native camera permission requires a choice and Web camera is disabled. Required legacy topic storage stays hidden compatibility; body hashtags are optional and omitted titles derive from body.

Title derivation retains a usable opening line; if it is shorter than four code points, use subsequent body text with single-space whitespace and the existing 160-code-point cap. Explicit titles retain their existing validation. The compact cover preview uses the same derivation (with its existing display limit); the stored body retains line breaks.

One compact safe-area top bar owns Back / title / Save Draft / Publish; text/media/event facts scroll independently below. Compact thumbnail/+/Adjust/Remove/Style replace permanent source/style panels. D-069 uses a compact media row and equal-width optional tools. Native focused typing uses only the controlled input to avoid first-character/IME overlap; inert blue hashtag/reference highlighting returns after blur. Web keeps live inline highlights, without a second detection line. Existing canonical persistence/Search and five-label/1–30-character validation remain; reading does not append hidden internal topic/type. Tags open a compact newest-first published-association collection (initial 30), using existing feed cards/confirmed likes, not keyword matches/fake heat. Recommendations/popularity remain future work.

The composer includes a live square (1:1) thumbnail. Users may long-press and drag to reorder up to nine photos with the first as cover or compose a text cover. Text entry has three full-height steps in the same account-keyed workspace: cover writing, style selection/preview, then title/body publishing (D-079, max80 Unicode cover characters). Back/system Back retain the form; reopening a text cover uses those steps. The final form has top Draft and bottom Publish actions. Blank copy derives from the title/body, clearing restores that fallback. Explicit drafts retain unfinished copy, and all display surfaces read the saved optional field while preserving the actual title/body. Owner edits can atomically save copy with text/tags; absent service never silently drops it. Source-first selection opens the editor without forced cropping; original/free/1:1/4:3/3:4, one-finger movement/two-finger zoom, a free-ratio corner handle, accessible zoom buttons, quarter-turn rotation and reset are supported (D-082). Done confirms the first image and returns the full selection; subsequent Add appends, Adjust edits one image, Set Cover moves it first and Remove only changes selection. Cancel/failure retains the previous image/body and publication is locked while editing. Re-edit/reset uses the session original, never an album overwrite. Detail/enlarged photos fit the stored composition; Home and Profile use stored proportions while generated compositions stay square. Auto is stable from the normalized displayed cover copy; white paper/note/collage/pool-blue styles appear in the dedicated style step (D-046/D-054/D-079). Closing retains choices; photos hide styles. Optional persisted style metadata requires activation, never silent fallback. No AI artwork or bitmap export.

Image-picker cancellation, missing results and invalid type/known size preserve the previous image/text and unlock selection. The publishing repository reads the local file and checks actual size/header before creating a post draft; upload MIME/extension comes from those bytes. Storage's existing 100 MiB/type restrictions remain unchanged. This client preflight is not full decoding, moderation or upload/draft recovery after an uncertain server write.

Events use a distinct composer only because time, format, and location are factual event fields. Needs and resource offers remain ordinary posts.

Recruitment/collaboration/其它 are ordinary optional body hashtags, not a separate marker row; keywords never assign them. The existing canonical tag/custom-label/search paths and guarded Save apply. Cover Auto/four styles expand only inside preview, not as a permanent form row. D-073 supplies optional rules-first tag suggestions and real topic aggregates; a separate opportunities area and learned recommendation models remain subsequent work.

Each new Post/Event route owns a fresh account-keyed form. Leaving with changes offers Save Draft / Discard / Continue; only explicit Save creates a local resumable record. Discard clears unsaved new input, while discarding a resumed edit keeps the last saved version. Drafts is reached from +, lists only this account's local saved records, restores the right composer and confirms deletion. Native metadata uses SQLite with both image/original copied into app-owned Documents before commit; Web stores one IndexedDB record with Blob bytes, not temporary URLs. No cloud synchronization or encrypted-backup claim; uninstall/storage clearing may lose drafts. Failed saving/loading keeps original data and conflicting/duplicate actions lock. Existing owned-post/Profile/comment/chat forms are outside this box.

Saved-draft publication first persists a local hold, so reloading cannot blindly resend it. Known uncertain references are stored for read-only checking; no-reference holds direct the owner to check Published manually. Only confirmed success removes the matching saved draft and replaces the composer with Detail. Local holds do not make canonical Event creation atomic, add server idempotency, repair initial response loss or authorize cloud cleanup. Ordinary cloud candidate rows created during explicit publication are not the local Drafts box.

An error in the final publish update triggers a read of the exact owned post, and of its matching owned Event when applicable. Confirmed publication follows the normal success path. Otherwise the composer retains the reference/body/media, locks editing/mode/image changes and offers only read-only “核对发布结果”; it cannot blindly insert another post. Errors never authorize automatic media/draft deletion. This state lasts only in the mounted account workspace. It is not durable publication idempotency, a timeout for every request, atomic event publication or orphan cleanup: initial draft response loss, definitive unpublished outcomes and partial event commits still need recovery design and live acceptance.

The current event composer interprets the entered wall-clock time in the device's explicitly displayed timezone and checks the UTC offset. It rejects nonexistent calendar dates and DST gaps; repeated DST times require an explicit matching offset rather than a silent guess. A wider timezone-selection flow remains subsequent work. Online participation and registration links are separate optional fields, with the same HTTP(S) validation used by detail display. In-person/hybrid events require a place; switching to in-person omits the hidden online link from persistence. Both the form and publishing repository validate these facts before creating a draft. The owner can change even a started event to a future time or leave its start unchanged. Review shows the original and proposed arrangements. Confirmation saves the existing post and event together.

## Search Model

Search spans posts, people, and events. Legacy organizations, tools, and resources may remain indexed during migration, but the default language and filters should emphasize the social model.

Search is a full-height pushed route with one fixed query bar (D-078). Its entry retains account-isolated in-memory terms, independent seven-day topics and prompts; typing makes no content query. Submission opens All (posts) / People / Events. Posts reuse Home's two independent media/title/author/like columns; All lists only posts. People/events use separated white rows and existing visibility-checked destinations, including canonical event-post links. Unavailable canonical posts are omitted, not rendered from stale projection covers.

All exposes relevance/latest and confirmed time/media filters. New supported post types must update filter choices, server predicates and compatibility together; current media choices do not define a fixed post-type taxonomy. Draft cancellation changes nothing; Clear retains order, a new keyword starts All/default options. Server filters precede the30-item cap; full responses are labeled as the first30, never total matches. The version/search RPCs are separately approved and active in Dev with preservation/read checks passed. Missing capability preserves original search; failed checks/results remain retryable and selected filters are never silently removed. Detail return retains keyword/scope/options; Back returns to the entry with query retained. Clearing history requires confirmation; topic taps retain the existing Topic route.

Local's region information bar shows the location/current city on the left and Choose/Change Region on the right. It opens full-height `/select-city`, outside the Home swipe surface and bottom tabs, with one return bar and canonical city search (D-077). First Local entry without a city opens the picker; cancellation preserves the original selection or leaves Choose available. Picking returns directly; changing city resets that feed's scroll, ordinary refresh keeps it. Region state is shared in memory inside the account-keyed workspace, not navigation callbacks/URL parameters or persistent storage. Chinese/English aliases filter choices; unknown text cannot become a region. Publishing retains the compact body-insertion picker. The author-public-region fallback and no-location-collection boundary remain.

## Relationship Model

```text
Person
├── posts and comments
├── follows / connections
├── direct conversations
└── created or joined events

Post
├── author
├── optional topic/tags
├── comments and saves
└── optional event

Event
├── organizer and participants
├── feed post
└── optional group conversation
```

## Open IA Questions

- Whether to add mutual connections later and how follower visibility/notifications should work; current one-way follows are accepted;
- Event RSVP and participant-visibility rules;
- Future group extensions beyond the D-043 creation/membership slice;
- Message retention, delivery, notification, blocking, and privacy behavior;
- Learned/semantic feed ranking and search relevance; D-075's light hybrid is selected, with tunable initial weights;
- Post-level Local visibility consent, location precision/retention and author-region fallback;
- How legacy resource-directory data is phased out or reused.
