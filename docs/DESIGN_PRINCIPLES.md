# Design Principles

D-082 keeps the batch visually quiet: a horizontal thumbnail strip with a cover badge and contextual actions on selection; free-crop drag/pinch coexist with accessible controls. Calendar dates have44pt targets and confirmed hour/minute input. Post/recipient sharing are full-height tasks with one fixed return/title and explicit Send. Message long-press actions use a compact pale-blue sheet, grouped icon rows and separate delete/recall confirmation. Profile cards share Home proportions and bounded titles. Refocus and pending likes retain confirmed content/counts; use opacity/color instead of extra symbols. Native gesture/keyboard acceptance remains separate.

> Engineering and design collaboration version  
> Version: 0.6 | Last updated: 2026-12-14

## Desired Product Feel

D-081 opens a bottom sheet from “…” on the owner’s post. Keep the title visible and group Edit, current visibility, Archive and Delete. Expand visibility choices on demand. Use a separate safe-area confirmation sheet with the exact post title, consequences, primary confirmation and quiet Cancel. Restore explicitly says Only Me; no permanent-clear action. Profile has one Manage entry beside the Published and Saved tabs while Published is active. Keep 44pt targets, readable labels, shared loading/empty/retry states and read-only uncertain-result recovery.

D-079 follows the three owner reference screens: compact white cover-writing paper with a soft blue canvas, subtle border/shadow, quiet quote/count and top Next; a separate square/style-strip page with bottom Next; then a calm title/body publishing form with top Draft and bottom Publish. Never stack the input, large preview and publishing fields together. Retain keyboard-safe scrolling and ≥44pt actions. Copy/title/body stay independent; empty copy falls back to the title. Clear over-limit feedback preserves input, including unfinished drafts. Long copy scales to fit the existing six-line composition; image accessibility labels still use the actual post title.

D-073 keeps discovery quiet: one44pt expandable “推荐标签” row, content-related blue choices and click-to-insert only, not a classifier/AI badge. Prefix completion is dismissible and preserves native input/references. Search topics use neutral rows, restrained ranks, actual seven-day counts, no fabricated heat score. Topic summary is a compact blue-tint inset; Detail views are secondary text, not a new Home metric. D-075 keeps Home geometry unchanged: optional Settings preferences expand only on request, with44pt topic/mode controls, explicit local-save failure/re-read, unavailable-service messaging and no forced onboarding survey or AI badge. Distinguish missing capability, error, empty and zero; reuse skeleton/retry controls. No inactive future AI/ad controls.

D-076 uses a full-height white Sign-in/Sign-up page with one fixed return bar, a small fish/SeaXX identity and a calm form, not an inset card, bottom sheet or decorative glow. Password visibility and explicit input clearing use48pt targets; masking, keyboard-safe scrolling and preserved inputs remain. iOS email/password request ASCII input; nickname still accepts Chinese. No inactive provider buttons. D-072's shared skeleton/list/detail, neutral media placeholders,44pt read-only retries, quiet success, pale-red definite failure and pale-yellow uncertain-write reconciliation remain. Never infer empty/zero or rollback from a failed read; existing D-062 like-opacity feedback stays unchanged.

D-071 separates the cleaned reference-fish install/Home mark from six distinct ocean-creature default users. Avatar illustrations may use independent restrained palettes (owner clarification); application controls retain blue/yellow. A compact accessible3×2 chooser has large labeled radio targets and selected outline/check, with no random changes during rendering. Sign-up offers a removable local preview until explicit Save in the verified profile.

Home supports familiar horizontal feed switching alongside explicit tab taps. Lock vertical intent early, leave screen-edge system gestures alone, cancel interrupted/multitouch gestures, and prevent a consumed drag from opening a card or activating a hashtag/like. Web feed previews disable text/image dragging; detail reading is unchanged. Switching feeds resets scroll; refreshing does not. Native gesture arbitration and pull-to-refresh still need later physical-device acceptance.

The product should feel young, open, concise, social, and optimistic. It should resemble a living community more than a professional directory or enterprise tool.

Use familiar interaction patterns, short labels, and few top-level destinations. Avoid traditional forum complexity, excessive category menus, dense dashboards, and forms that make users classify their behavior before they can participate.

## Visual Foundation

D-064 keeps Back, title and top-right Save fixed in the separate profile editor. Center the round avatar with a camera badge, reveal its options on tap and expand a single field within the grouped rows. Company public opt-in uses a60pt whole-row accessible switch inside soft-blue grouping,16pt title/13pt state. Published count shares24pt aligned line metrics; Saved has a quiet vector lock/accessibility hint instead of a right caption. Three Messages shortcuts use coral/blue/lavender icon tiles, readable labels/actual latest dates, not fake avatars or unread counts. Detail rows reflect current real content; conversation styling stays. Keep failure/unknown/privacy guards and defer real mutual-menu visual owner acceptance.

D-063 unifies own/public profile hierarchy: compact pale-blue avatar/name/number/context and real social metrics, optional subdued role pills/bio, then a rounded white Published (owner also private Saved) collection. Public introductions expand rather than occupying the whole first screen. Settings is a44pt actual top action; role presets wrap at44pt and preserve free input. New-friend cards align avatar/name/two-line role/region without separate buttons or varying bios. Messages uses neutral rows in one unified list below interaction shortcuts, without type-filter pills or fake notifications. Chat details group real identity/relationship and safety actions; content choices use restrained blue/lavender/sun icons, not reference-only calls/skins/tools. Private images fit without forced crop and can open full-size; public-post cards have current cover/title/author. Selection remains removable and sending explicit; honest unknown/errors replace speculative relationship or delivery states. Keep safe-area/keyboard ownership and existing default fish/global palette.

Pending comment likes/unlikes retain their confirmed number and heart selection; fade the target button to55% opacity without adding/replacing text or a loading symbol. Restore opacity and apply the actual readback after confirmation. Preserve duplicate-action locks, accessibility busy state and separate unknown/error handling (D-062 refinement).

D-062 uses a compact centered heading and friend-shortcut region before colored destinations. D-082 fills this region only from actual recent direct conversations; empty/failure states remain honest and no invented contacts appear. More has one centered label, symmetric padding/explicit font metrics, without mixed-size secondary text on the same line. Routine success belongs in the updated list/control; hide/fold uses nearby feedback. Verified reports may use a brief safe-area, touch-through blue notice, not a permanent composer row. Keep failures/recovery visible.

Comment menus use a real selected-comment preview above grouped white cards with restrained functional badges. Share remains destination-first without a content card. Keep long reading calm, controls reachable in a scrollable small-screen sheet and pending channels clearly unavailable. This is not a global palette/fish redesign or permission to add decorative inactive shortcuts elsewhere.

D-060 adds Received Post Saves as a fourth independent vertically labeled Profile/Person aggregate; four narrow-screen cells distinguish this from the private Saved collection. Detail's star shows real saves or an unknown marker, with exact accessibility count. Saver identities/comment saves remain private. Generated covers wait for positive measured width before painting type, keeping decorations/geometry stable instead of flashing a full-width font in a half-width card.

D-053 completes the social identity row with real `关注 / 粉丝 / 获赞` on self/visible user pages. Do not substitute publication, comment or private-save counts for follower/received-like totals. Keep these as clear non-clickable aggregates until roster/list behavior is separately approved; counts refresh on return, format compactly with exact accessibility labels and use an unknown marker while unconfirmed. Owner collection quantities belong beside Published/Saved tabs, and Saved remains private. Missing service is explicit rather than a fake zero.

Owner Profile uses D-052's social hierarchy rather than a settings/dashboard layout: a restrained pale-blue identity header, one Edit pill, avatar and independent name/number, D-053's real Following/Followers/Received Likes aggregates, then a white rounded-top Published/Saved content panel. Blue underline indicates the current tab; square two-column previews show real selected photos or stored title-cover styles. Saved's owner-only label is explicit. No decorative shortcut tiles, fake follower totals, dark-mode imitation, duplicate composer or unimplemented icon actions are added from the supplied reference.

Follow system appearance (D-085) without remounting forms. D-070 adopts the owner's Blue Radiance and Blazing Yellow screenshots as screen-color references, replacing the prior cobalt. Samples are converted from the embedded display profile to sRGB, not asserted official Pantone print conversions. Full rules: [Brand guide](BRAND_GUIDE.md).

Primary tokens:

- primary blue `#58C9D5`;
- readable blue `#126B78`;
- soft blue `#E8F7F9`;
- on-blue text `#123C43`;
- canvas `#F8FAFA`;
- ink `#14233B`;
- sun accent `#FEE813`, pale yellow `#FFFBD8`.

Use reference blue for brand/action fills and small accents, with white cards and very pale tint surfaces. Small links/functional strokes use readable blue, and bright-filled buttons use dark ink rather than low-contrast white. Yellow is a restrained highlight, never a competing page background. Semantic red for destructive/error feedback is unchanged. Avoid decorative per-item colors and large added shapes.

## Playful Editorial Layer

The prototype should feel like a young independent magazine translated into a social app, not a corporate dashboard. Use rounded, confident display type, small geometric marks, restrained accent strokes, and occasional blue, coral, yellow, or lavender brand moments. Posts, conversations, and repeated search/list items use consistent white or neutral surfaces rather than alternating colors by type.

Playfulness must remain subordinate to usability. Decorative color stays behind content or in small labels, selected states, unread badges, and major feature moments. Do not rotate or recolor every repeated item. Text contrast stays accessible, and critical controls retain familiar placement and generous touch targets. Avoid dense illustration, novelty navigation, excessive motion, or decoration that looks interactive.

## Brand Character and Default Avatar

The public product name is **SeaXX** (D-070). Product identity uses SeaXX, not the provisional `by SeaXX` lockup. Use the reference-based white ribbon/infinity-like fish for the install icon and Home refresh mark; users choose among six D-071 ocean avatars. Functional search/heart/star/settings/navigation icons retain distinct outlines. Uploaded profile images stay unchanged; install icons have an opaque square master without baked system corners. The icon/splash source update requires a future authorized native package, not just JS refresh.

D-051 separates the editable name from the public unique seven-digit account number. Registration leaves the optional name blank with a direct `xx_七位号码` hint; only the server allocates the real number and default name. Never preview a fabricated assigned number. Profile/Person show the confirmed number as small neutral text beneath the name; avoid ID badges or duplicate numbers in feed cards. A custom name may repeat and changing it does not change the number. Preserve existing saved names, including literal `momo`, “新用户” and D-050's eight seed names. Fiction remains disclosed in biographies/posts and restricted manifests remain the cleanup authority. Use the D-071 ocean-avatar registry and the confirmed SeaXX product name, not an `XX` avatar mark. Generic `xx` remains only a legacy/missing-label rendering fallback, not a new registration name.

Interface copy should be direct. Prefer short labels such as “正文,” “评论,” “聊聊,” and “发起活动” over instructional paragraphs. Publishing and post-detail screens should contain only the guidance required to complete or safely understand an action.

## Mobile First

Prioritize thumb-friendly navigation, readable cards, forgiving input, safe-area handling, accessible contrast, and clear loading/empty/error/offline states. Do not introduce desktop-first density.

## Mobile Surface Rules

Primary destinations use the top safe area, a vertically scrolling content surface, and enough bottom inset for the persistent tab bar. Secondary routes such as Post Detail, Chat, Search, Edit, Sign-in, and legacy Resource Detail own one compact mobile top bar; do not stack a native navigation banner and a second page title.

The persistent bottom navigation belongs to normal page layout rather than floating above content. Match it to the canvas, avoid a decorative top border or upward shadow, and do not duplicate its height as page-bottom padding. Browser previews may use a small explicit inset, but must not simulate a full iOS home-indicator area when none exists.

Bottom controls share one platform-aware spacing calculation. Keep the iOS gesture gutter compact rather than adding full safe-area padding and generous row padding together; preserve small/landscape insets and full Android/Web insets. Composers do not add a second bottom gutter above the iOS keyboard. Retain at least 44-point touch targets and validate gesture clearance on the installed phone.

Post Detail uses a separate compact variant without changing accepted Tab/Chat spacing: a 52-point symmetric control row and bounded iOS inset reduction (34 → 12 points; smaller insets up to 12 unchanged). Empty comment text sits inside a 44-point field with a 20-point line and equal 12-point top/bottom padding, not the default top-biased multiline inset. Populated comments retain multiline sizing up to 100 points. Do not remove every gesture-space pixel simply to hide the white gutter; final phone keyboard/gesture review remains necessary.

Ordinary navigation icons use distinct, unframed outlines with one fixed glyph size and aligned container. Selection changes blue/neutral color, not size, rotation or background. Avoid circular avatars/rings as navigation substitutes and avoid font-character fallbacks. Only the center Publish plus carries an upright blue rounded-square background.

Keep conversation composers and post-comment composers anchored above the bottom safe area. Search is full-height with a fixed query bar and equal-width result scopes after submission (D-078). Posts reuse Home's double-column cards/neutral canvas; people/events have separated white rows and All has clear headings. Posts' quiet relevance/latest/filter row opens a blue-selected bottom panel with44pt grouped choices, Cancel/Reset/Apply and an applied-filter summary. Optional like-read failure is a compact retry row. Its entry retains quiet history pills and two-column prompts, without fake hot lists, camera/voice/AI controls or a promotional hero. Every input screen must avoid the iOS keyboard instead of covering active fields/actions.

Use a 44-point minimum touch target for navigation and primary controls. Home uses the reversible D-057 two-column trial. On narrow screens, remove nonessential brand copy and allow compact control groups to wrap. Rich color belongs mainly to discovery surfaces; long reading, forms, chat, and detail screens remain calmer.

## Few Surfaces, Flexible Behavior

Home, Community, Publish, Messages, and Profile are enough for the initial app. Do not create a new destination for every content type or user intent.

Recommended, Local and Following are feed views rather than boards. Needs, resources, opportunities, and experiences may all be expressed in normal posts. Topics and tags help discovery but should remain optional in the interface.

Give each global action one obvious home. Publish belongs to the center navigation action, existing conversations belong to Messages, and account management belongs to Profile. Do not repeat generic entry cards for those actions across unrelated screens. Search is the intentional exception and may remain available as a compact header action wherever discovery is useful. Contextual actions such as commenting on a post, messaging a specific person, or opening a specific event remain close to the object they affect.

## Home Is Social

Home's heart directly likes/unlikes, rather than opening Detail (D-048). A filled blue heart represents confirmed selection; retain real totals, pending/error feedback and a 44-point target. Images and author names keep independent navigation.

Logged-in Profile is a quiet white personal-content surface: compact identity, supplied introduction/context, one Edit entry, uniform neutral statistics and published/saved lists. Omit empty-field rows, colorful/rotated statistics and background ornament. Bound long introduction previews; retain full fields in the existing editor. Detail dates and secondary actions use readable contrast/type. Existing bottom gutters are unchanged.

The existing fish mark doubles as a 44-point, accessibility-labeled refresh action; native Home also supports pulling down. Refresh should not blank loaded cards or reset the view/city. Show progress and a retryable failure without adding another permanent header element.

Home starts with one compact white row: fish mark left, Recommended / Following / Local centered, Search right. Remove “电商人社区” and the second permanent tab row as well as slogans, Latest and “正在聊”. Balance the two 44-point side lanes, keep tab targets at least 44 points wide and use a short blue selection underline. Only Local adds the60pt white region information bar: blue location icon/current city left, a44pt Choose/Change Region action right, thin divider (D-077). City selection opens a full-height page with one return bar,48pt search,68pt rows/current blue tint and a short factual location hint; keep room for actual future needs without speculative controls. D-057 trials two independent masonry columns of neutral white cards, with image, up-to-two-line title, avatar/name and real likes; omit separate excerpt/tag lines and timestamps, colored type pills or heavy shadows. Global Publish remains in navigation only.

Use one consistent post-card surface across content types. D-054 keeps explicit tags as plain blue text, without exposing internal topic/type labels. The card must not change color by question, experience, warning, event or resource offer.

In the D-057 Home trial, show the actual uploaded photo at its stored proportions with 2:3–16:9 preview bounds for extreme images. Generated title compositions remain square rather than stretching their artwork. Both use the same compact title/identity/like hierarchy below; explicit owner preference supersedes the former Home-specific title-versus-excerpt distinction. D-046's paper/note/collage/pool variations remain, never category-based card colors. Use 8-point column gutters, independent heights, small image/card radii and at least 44-point author/like touch heights. Keep width-scaled generated type and high contrast. No fabricated photography or new theme. Profile reuses the same masonry/card hierarchy; Detail retains its own presentation, and the single-column card remains available if the owner rejects the trial.

Outside the compact Home trial, adapt the lower card copy to the media type: photo/video cards show the title and generated-cover cards may show body context instead of repeating it. Video previews use a centered play mark/duration; multi-image previews use a compact count badge. D-082 supports ordered image publishing/gallery; video overlays still do not imply implemented upload/playback.

## Post Detail Is a Social Reading Surface

D-059 adds Share and private Save/Unsave to the comment menu without more footer icons. D-060 changes Share to a forward arrow and opens one app-owned safe-area sheet for posts/comments after dismissing the comment menu. Show actual recent-conversation shortcuts and explicit recipient confirmation (D-082); WeChat stays honestly pending. Never fabricate contacts/logos. System sharing is optional More only, after app-Modal dismissal on iOS. Profile Saved keeps quiet Posts/Comments sub-tabs with source-post context and ≥44-point unsave. No public comment-save totals or new destination; D-060 separately permits post-save aggregates only. Reports remain collection-only, not a staffed queue/verdict.

Generated covers remain directly below the author bar with the same square/style as discovery, without requiring a Storage URL; retain full title/body so bounded cover text does not lose long titles. Uploaded photos retain their uncropped viewer. Modal controls use a local SafeAreaProvider/native SafeAreaView, not guessed offsets or stale initial metrics. Publish title input reserves explicit line-height and symmetric vertical space; inputs/validation stay unchanged. Updated phone visual/interaction acceptance remains required.

Uploaded post images are tappable to a quiet, full-screen dark viewer, fitted without further cropping. Keep close and bounded zoom/reset controls at least 44 points, outside the independently scrolling image. Preserve the post/comment draft underneath; a failed load offers retry rather than a blank unexplained screen. Pinch to zoom, drag when enlarged and tap to close. The viewing backdrop stays dark in both appearances.

Discovery preview geometry must not force destructive image selection. Preserve the complete photo by default and fit it in Detail/enlarged previews. Optional editing stays in a calm independent modal: familiar ratios, drag/zoom, rotate, reset, Cancel and Done, with at least 44-point controls. Retain the in-session original, apply only on Done and preserve the current selection/body on failure. No decorative filters or heavyweight editor (D-047).

Post Detail should use a compact mobile top bar rather than a large page banner. Author context, title, and body form one continuous reading flow on a calm white surface. Avoid placing the full text inside another oversized decorative card.

Integrate author/avatar, Follow (owned Edit) and Share with return rather than repeating another author block. Media starts below that bar; title/body, publication/update time and compact personal hide/restore precede avatar-led comments. Like/save/comment access accompanies the bottom composer; while writing, prioritize input and Send. D-058 permits the specific comment actions below, not copied extra social tools. Keep the composer anchored at the bottom. The detail surface remains quieter than Home: typography, spacing, fish avatar and restrained blue accents provide personality.

D-058/D-059 comments use neutral text rows, not nested cards/colors. A blue heart indicates confirmed liking; never fabricate totals. Reply/Fold/More retain 44-point targets, with metadata wrapping at narrow widths. Show at most one visual indentation level, smaller reply avatars, an addressed-name line for continuing replies and compact expand/collapse. A root folded by this viewer becomes a neutral restore placeholder, not a global deletion or negative score. Long press/More opens one safe-area bottom menu with Reply, Share, Save/Unsave, Fold/Restore, Report and Cancel; unavailable actions are visibly disabled. Do not add forwarding/share contacts, polls, screenshots or notifications from the reference. A small target row above the existing composer makes replying explicit without a second editor; preserve body text when changing/cancelling. Report reasons and receipts remain private, and unknown write results do not show success.

Rendered explicit tags use blue inline # text without chip backgrounds/borders. Body hashtags open actual-tag topic collections; append only missing canonical labels, not hidden topic/type, preserving stored text. Blue must remain readable on white. D-055 paints recognized hashtags in the body editor itself while a real controlled input retains selection/IME/cursor and accessibility. Do not repeat the tags below it or make the painted layer intercept touches.

While composing, a compact 44-point tool row exposes @ and +. Their neutral, bounded selection sheet must preserve the draft and return focus after dismissal. Quoting inserts a short post reference, not an oversized preview or the author's full text. Image/camera/group/place tools are explicitly unavailable pending implementation; never suggest they have sent or saved data. City selection similarly uses a bounded searchable catalog rather than arbitrary free-form region submission.

## Community Connects People

Community combines suggested people and upcoming gatherings. It must not become another post feed or a deeply nested group directory. The goal is to create a clear next social action: view, greet, join, or start something.

Public Person puts Follow/Following and Chat side by side in equally sized, at least 44-point actions. Blue emphasizes Follow; Chat is a quiet outlined secondary action. A failed/uncertain relationship read disables toggling and offers a named read-only retry, not an apparently successful following state. Hide self-follow and keep guest sign-in explicit. Do not require opening a person's post first.

## Publishing Is Open

D-069 supersedes D-068's large tinted media wrapper with a compact thumbnail/add/actions row and quieter equal-width tools. Center every complete tab icon/label group alongside + using one button layout; do not rely on the library's top-aligned vertical defaults. For native typing, the controlled input is the sole painter while focused, including the first Pinyin character; restore inert tag/reference highlighting after blur. Web keeps live mirrored highlighting with a transparent input from the initial empty render. This bounded change prioritizes IME stability; don't rewrite text, replace the input on each keystroke, or alter saved references. Native blue reading/blurred editing remains. Physical first-character/Chinese keyboard acceptance remains distinct from component paint checks.

D-068 refines presentation after the first owner TestFlight trial, without changing content or branding. Use an app-owned bottom sheet with blue icon tiles for Album/Camera/Text, quiet Event/Drafts actions and Cancel. Respect modal-local safe areas, bounded scrolling and actual iOS dismissal before presenting a picker. Keep the white writing canvas; distinguish media with a pale-blue inset area and group the existing optional tools/location with a light outline. Title accents reuse the existing restrained yellow. Profile must not expose an inherited blue footer above navigation; the center + aligns to the entire control row rather than the icon lane. Native acceptance remains separate from Web inspection.

D-056 permits compact neutral # / @ / Quote / Opportunity tools below writing, followed by a thin-divided city row. Targets remain ≥44 points and wrap on narrow screens. These are optional cursor helpers, not another tag form/category. UUID-bound names/quotes are blue; authoring/derived covers/collection previews hide internal markup. Bounded selectors preserve selection and return focus on dismissal. No polls, fake popularity or inert settings icons. Manual city insertion explicitly means public body text, not GPS/POI or Local filtering. Old builds without image processing show an early update notice, disabled unavailable transforms and working Cancel/original completion; do not imply JS refresh installs native code.

The default composer asks what the user wants to say, not which board they belong in. A title may be derived; optional body hashtags are recognized without topic/separate tag controls. D-055 separates Event into its own similar full-height page, reached from +, because time/place are factual fields; it can also use one poster.

Recruitment/collaboration/其它 are ordinary explicit body hashtags, not a dedicated shortcut row. Reading uses plain blue text, prioritizing explicit intent labels without colored banners or mandatory fields (D-044/D-054). Do not append legacy internal topic/type as a tag or invent tag heat.

Keep writing central; tags are blue inline, not another input/detection line/category/chip wall. Preserve line breaks and exclude URL/code; validate limits explicitly. Old tags enter owned editing locally without automatic saving. Required topic storage is hidden compatibility, not classification. D-073 suggestions remain optional and aggregates must reflect actual visible data; future AI requires separate approval.

The + sheet offers Album / Camera / Text / Create Event / Drafts, retaining restrained blue/white. Photos first open basic editing, then writing; text enters directly with generated cover. In either composer, contextual media + offers only Album/Camera; clearly named Remove clears only the selected photo, preserving text. Cancellation/denied permission preserves content. No music/live/filter/poll/AI tools copied from references.

Show Auto/four style thumbnails only inside the expandable cover preview, with selected state and at least 44-point targets. Photo selection hides styles. Tap the main thumbnail to enlarge; closing preserves text/choice. Avoid fake handwriting or page-wide random colors; natural paper/collage cues belong only inside the cover.

Standalone composers use a calm white canvas and borderless title/body, without mode tabs or bottom navigation. Back/short title/Save Draft/Publish fit one compact safe-area bar, even at 320 points. Media/actions and quiet event facts scroll below. Leave offers Save/Discard/Continue; only explicit saving appears in the account-local Drafts list. Saving failure keeps writing; deleting confirms and never suggests album/post recall. New creation starts empty. Preserve media limits, safe areas and uncertainty/account locks; don't imply cloud sync or invisible autosave.

## Messaging Is Calm and Safe

D-065 conversation rows reveal two76pt actions on left swipe: pool-blue Pin/Unpin and coral Delete, with real vector icons/short labels. Show a unified conversation list below interaction shortcuts, without the removed All/Direct/Groups filter strip. Full swipe only reveals; never auto-delete. A quiet blue tint/small pin marks personal pinned rows above other conversations. Keep one expanded row and a44pt More/long-press alternative, preserve vertical scrolling and suppress drag-triggered navigation. Confirmation uses a restrained coral icon, names the target, explains personal-only clearing/new arrivals/no group exit and prioritizes Keep Chat; final Delete is separate. Pending uses control opacity/locks, not success text; ambiguous results offer read-only checking. No decorative per-conversation colors or changed global branding.

Chat should feel direct and lightweight. D-082 permits picker-confirmed private-image batches, independent public-post selection, explicit-recipient post/comment sharing and guarded long-press message actions. Partner SDKs remain pending. Avoid calls, disappearing content, reactions and complex group administration before basic delivery and safety are validated. Make reporting, blocking, and sensitive-information reminders available before release.

The conversation inbox follows a familiar Chinese social-app pattern: a unified light list, avatar, name, timestamp, one-line context/preview, and a compact unread indicator. Do not assign decorative colors to individual conversations. Activity shortcuts may share one neutral panel and use the product blue only for icons and unread emphasis.

## References, Not Copies

- Use Xiaohongshu as a reference for approachable mobile discovery and contribution.
- Use modern messaging products as references for conversation clarity.
- Use bright pool-blue, white space, and sunny accents as broad visual inspiration.

Do not copy protected layouts, icons, mascots, illustrations, or branding.
