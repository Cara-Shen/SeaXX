# Local iPhone Acceptance

> Engineering collaboration version | Updated: 2026-10-12

## Native image-module preparation — 2026-10-12

### Development-signing renewal — 2026-10-15

After the owner reported “SeaXX is no longer available” and connected the phone for recovery, the existing Personal Team built and signed the current Debug app successfully. Read-only signature verification reports `valid on disk` and `satisfies its Designated Requirement`; the renewed embedded profile expires at `2026-10-23T00:05:17Z` (October 22, 17:05 PDT). Device membership, application/team identifiers, debug permission and allowed keychain groups match. The expired original installed profile was not retrieved, so the original symptom remains consistent with, not independently proven to be, seven-day expiry.

The connected physical iPhone confirms successful **over-installation**, retaining `dev.seaxx.preview`, version 1.0.0 (1); no uninstall, data-container clearing, account switching or trust/security change was performed. Current native dependencies include ExpoImageManipulator 57.0.21. Typecheck/lint pass. Build log: `/tmp/seaxx-renew-signing-20261015.log`. Existing LAN Metro on port 8082 remains running at the same address.

Automatic launch with the existing development-client URL was denied by iOS with its generic signature/entitlements/user-trust security error. Host-side matching checks above do not prove device trust. Owner must open the app and report the exact prompt; only if it identifies an untrusted developer should the owner personally trust their own development identity. No trust bypass or repeated install was attempted. Home loading, session/draft preservation and real native image editing remain unconfirmed for this new installation.

Completed CocoaPods integration with installed SDK-compatible `ExpoImageManipulator 57.0.21`, without changing the Personal Team, bundle identifier or signing configuration. The initial restricted CDN lookup failed; a permitted retry of `pod install --no-repo-update` succeeds. An unsigned generic-device Debug build with `CODE_SIGNING_ALLOWED=NO` succeeds; both SeaXX executable and debug library are arm64, with ImageManipulator symbols in the linked debug library. Logs: `/tmp/seaxx-image-editor-pods-20261012.log`, `/tmp/seaxx-image-editor-native-20261012.log`; build: `/tmp/seaxx-image-editor-native-20261012/Build/Products/Debug-iphoneos/SeaXX.app`.

This unsigned app is preparation, not a signed installable distribution or phone pass. No device install/launch, pairing, Apple provisioning request or phone settings change occurred. At the owner's later trial, sign/install using the existing Personal Team, then check image selection, crop/rotation/reset/Cancel/Done, keyboard and safe-area behavior. Current phone binary may still need the module update. Native processing, real new-photo upload and runtime safeguards remain unverified. Fresh 216/216 Node tests/type/lint pass; JS/component evidence is recorded separately in `QA_PUBLISHING.md`.

> Current priority (D-036, 2026-10-09): ordinary owner use and bounded assistant routine checks, not exhaustive device testing. Deliberate weak-network/rare-failure exercises below are deferred, not passed and not prerequisites for owner-only trial. Keep basic privacy/permissions and reproducible blockers; distinguish screenshot, owner report, Web and actual native evidence. No forced account/network change is requested now.

## Boundary

The owner has chosen a free Xcode Personal Team for initial device testing while no company entity exists. This is local development, not enrollment, EAS upload, TestFlight/App Store distribution, a final publisher identity or a product-name decision. `dev.seaxx.preview` is a reversible development bundle identifier. Keep Apple credentials and device identifiers out of source and QA reports.

## Current readiness and next grouped pass — 2026-10-09

Read-only Xcode query confirms a paired/available physical iPhone 17 Pro with SeaXX `dev.seaxx.preview`, version 1.0.0 (1). Restricted discovery first failed to initialize device services; a permitted read-only query succeeds. No install/launch/security/network change was performed. Both existing Metro listeners (8081/8082) remain running. Installation version alone does not identify the loaded JavaScript bundle or establish current native behavior. Full local regression is now 165/165 plus type/lint; six new group HTTP-fault cases use a simulated loopback server, not the phone. Prior iOS export retained, not rerun.

The owner supplied three native screenshots from the requested pass (listed below). Record each result as observed screenshot, owner-reported, failed or not exercised; screenshots do not close motion, typing, touch or network journeys.

### Owner-confirmed non-submitting interaction pass — 2026-10-09

After the grouped request, the owner reports “这些都没问题”: phone navigation/return through the requested Home, Community, Profile and Search paths; comment typing with keyboard dismissal/reopen and text retention; and unsent Publish input retained across Post/Event and primary-tab switches. Record these three limited journeys as **owner-reported pass**, not independent observation, new screenshots or cloud persistence. No send/publication/profile/auth/network mutation is reported or performed by the agent. This confirmation does not cover native picker/crop, sharing, cold launch, account changes, media upload, successful commenting/chat, or actual network interruption/recovery. The phone's current account/loaded JS version is not identified. Next: identify the existing QA phone account and separately agree a bounded weak-network message/retry batch; do not restore removed QA C to G1 or silently switch/sign out the owner.

### Owner-supplied native screenshot review — 2026-10-09

- `/Users/carashen/Downloads/IMG_3281.PNG`: Home loads actual QA G1 feed content; compact header/tabs and single-column card render. Five bottom controls/labels are fully visible with no apparent clipping or uneven vertical placement. Safe-area appearance passes for this one pictured state, not measured touch targets, scrolling or all screens.
- `/Users/carashen/Downloads/IMG_3282.PNG`: QA event post opens; native keyboard is visible. Empty comment input, Send and @/+ tools stay above it without apparent overlap; placeholder appears vertically centered. Send is pale while the field is empty, consistent with the input guard. No typed draft, submitted comment, keyboard dismissal/reopen or mention/reference sheet interaction is established.
- `/Users/carashen/Downloads/IMG_3283.PNG`: Same post with keyboard absent shows comment/like/save controls fully visible near the bottom; the placeholder appears centered and the remaining gesture gutter is compact. The two stills establish two keyboard layouts, not the animation/gesture or dismissal flow.
- The right-side gear/Tools overlay visibly obscures Home's search area and Detail's share area. Installed `expo-dev-menu/ios/FAB/DevMenuFABView.swift` contains the matching Tools/gear floating UI; it is a development-tool overlay, not a SeaXX navigation icon. Header search/share accessibility must be rechecked without that overlay; no app layout, native preference or build configuration was changed to hide it in this review. Production omission still requires release-build validation.
- These images establish native content rendering and this limited static Home/Detail keyboard/safe-area appearance. They do not identify the signed-in account or loaded JS version, prove successful follows/likes/sends, or close cold launch, return gestures, Publish/picker/account/chat and real network interruption/recovery. No code/cloud data/credential/install mutation or new regression/build run in this screenshot-only review; prior 165/type/lint baseline retained.

First pass: retain the current signed-in identity and connectivity; no cloud submissions:

1. Open SeaXX, capture Home, switch Home/Community/Profile/Search and return. Confirm primary controls and bottom icons are visible/aligned; note if a development connection page or stale UI appears instead.
2. Open an existing post, focus comments and type `本机键盘检查，暂不发送` without Send. Capture keyboard plus bottom controls; dismiss/reopen keyboard and clear only this test text. Do not overwrite an existing draft or tap like/save/follow/hide.
3. In Publish, only if existing drafts are blank, type `本机草稿检查，暂不发布`; switch Post/Event, another tab and back. Check retention, keyboard and return/discard prompts. Do not publish, upload or modify an existing draft. Restore the test form blank afterward.
4. If convenient, open the native image picker and cancel without choosing a photo or granting an unexpected permission; verify the existing form is unchanged. Permission prompts remain owner-controlled. Screenshots may redact unrelated private notifications/content.

Real weak-network sending is a separately scoped batch: agree on QA identity/session changes, exact recipient/event and labeled text plus same-intent retry, then the owner changes only the test phone's connectivity and restores it. Load the development app first; losing Metro while offline is not evidence of an app data-flow defect. Do not disconnect the whole Mac. QA C is removed from G1 by the successful earlier permission test: do not restore it or create another group/account as a convenience. Current native keyboard/safe-area, actual disconnect/reconnect and concurrent-failure gates remain pending.

## Preparation evidence

- Xcode 27.0 is selected and the first-launch check exits successfully.
- Node 24.21.0 and CocoaPods 1.17.0 were installed with Homebrew. Use the Node 24 path only for build commands, without relinking global Node. Homebrew also updated required dependencies and automatically removed old tool versions/download caches; project source was not removed.
- Expo SDK 57 generated `mobile/ios` with iOS-only, no-clean/no-install prebuild and preserved React/React Native versions. Generated native files are ignored; make durable changes in app configuration, not by hand in generated files.
- TypeScript/lint and all 91 local regressions pass under Node 24. CocoaPods exits successfully (112 installed pods), and its generated local Xcode environment points to Node 24. Native compilation initially emits third-party/Xcode diagnostics, including misleading zero-exit command diagnostics; an incremental unsigned build explicitly reports `BUILD SUCCEEDED`, and the arm64 executable, debug library and compiled assets exist.
- The owner completed account login, device pairing/developer mode and Personal Team selection. Read-only details confirm a connected physical iPhone 17 Pro on iOS 26.6.2, paired with Developer Mode enabled. No agent changed device security or created account credentials.
- The signed build exits successfully. Restricted-environment signature validation initially reports `CSSMERR_TP_NOT_TRUSTED`; the same artifact's unrestricted read-only verification exits 0 and explicitly reports `valid on disk` and `satisfies its Designated Requirement`. No trust settings were overridden. The installation reviewer initially blocked the stale failed check; installation was retried only after this positive verification evidence.
- Installation is confirmed by a device-scoped app query: SeaXX, `dev.seaxx.preview`, version 1.0.0 (1). First launch is denied by iOS with a generic signature/entitlements/developer-trust error. Read-only local checks confirm an unexpired profile containing the device, matching app/team/debug entitlements, and no app keychain-group request outside the profile. These checks do not prove device trust or successful launch. Ask the owner to open SeaXX and report the exact phone prompt; if untrusted, trust only their own development identity personally. No repeated installation, trust override or native-journey pass is recorded.

The owner subsequently reports that SeaXX opens. Record this as owner-reported opening, not observed Home loading, cold-launch acceptance or proof of a particular security-setting change. The same app/version remains installed and the existing Metro service still listens on port 8081. Device Hub shows screen sharing unavailable because this device runs iOS 26.6.2 and its sharing surface requires iOS 27.0 or above. Do not upgrade the device or substitute simulator/Web evidence; request the current phone screen to distinguish the development launcher from actual app content.

The owner further confirms seeing the post Home feed, not the development connection page. This is owner-reported initial content loading; the agent has no phone screenshot or direct native UI observation. Cold launch, navigation, safe areas, keyboard/picker and network journeys remain pending. TypeScript/lint still pass; no app code or cloud data changed in this follow-up.

Installation is verified; opening and initial Home loading are owner-reported. Other native journeys remain pending. Compilation and Mac-side signature validation are not device acceptance.

## Home/detail revision after owner review

The owner reports no Home obstruction, but requests a calmer compact header, working Recommended/Local/Following tabs and one white card per row. The revised client removes the hero/Latest/section heading, uses plain searchable hashtags and restructures Detail around the author header, content, timestamps, comments and fixed actions. One-way follows, manual-city selection without GPS, real likes and reversible account-private hiding are approved development boundaries, not completed native acceptance. The new social migration is prepared and awaiting separate hosted activation approval. All 99 local regressions, clean TypeScript/lint, isolated rollback-only SQL checks and iOS export pass. The browser still reports 1280×720 after a requested mobile override, so no new phone-width or native pass is recorded. Keep the existing installation/Metro service; ask for actual refreshed Home and Detail screenshots, then test keyboard/safe areas, tab selection and installed-app sharing. Cloud interaction QA requires separately scoped confirmation.

## Owner-controlled setup

1. Keep the iPhone connected/unlocked. In Xcode 27, open Xcode → Open Developer Tool → Device Hub; choose the physical device, not a simulator. Complete Pair and device prompts personally.
2. If requested, enable Developer Mode in Settings → Privacy & Security, restart and confirm after unlocking. This changes device security; do not perform it silently.
3. After Pods succeed, open `mobile/ios/SeaXX.xcworkspace`. Select the SeaXX target and the owner's Personal Team in Signing & Capabilities, then the physical iPhone run destination. Certificate/provisioning creation, Keychain prompts and install/run confirmation remain owner-controlled.
4. Use compatible Node 24 for `npm run ios:device`, or Run in Xcode. Keep existing Web previews intact. Connect the development client to the Mac's Metro server, with device-local network permission confirmed by the owner. An iPhone's localhost is not the Mac.
5. Free provisioning expires after 7 days from issuance and may require rebuilding/reinstalling. No paid account purchase is required for this personal local path.
6. If opening SeaXX shows an untrusted-developer prompt, inspect Settings → General → VPN & Device Management → Developer App. Only the owner may confirm trust for their own Apple account/test signing identity. This authorizes apps signed by that identity; do not trust unrelated developers or change device-management policies. If the entry is absent or the error differs, record it and diagnose instead of assuming trust is the cause.

## Grouped acceptance after installation

Record passed/failed/not exercised with device/OS/app versions and relevant screenshots, not a single overall completion flag:

- Cold launch, Home/community/profile/search navigation, bottom safe area and return gestures.
- Sign-in and restored session; keyboard visibility and dismissal on sign-in, publishing, comments, profile/edit and chat.
- Native photo picker and crop; retain unpublished input when changing mode/tab or cancelling. Do not publish/upload merely to test the picker.
- Read the existing QA post/chat and reopen. Actual new content/messages, reports/blocks, recovery emails and password changes need their own in-scope approval; this installation is not approval for cloud test mutations.
- Group actual network interruption/recovery with the [direct-messaging device checklist](QA_DIRECT_MESSAGING.md#grouped-device-network-acceptance--still-pending). Local HTTP fault tests and normal reloads are not live reconnect evidence.

References: [Apple membership comparison](https://developer.apple.com/support/compare-memberships/), [Device Hub pairing](https://developer.apple.com/documentation/xcode/pairing-your-devices-with-your-mac), [Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device), [Expo local development](https://docs.expo.dev/guides/local-app-development/).
