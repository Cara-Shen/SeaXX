# Authentication and Experience State Review

2026-11-10 · D-072 · Local implementation/regression, not universal bug-free or physical-device acceptance.

**Later authorized delivery:** Owner subsequently requests upload. D-071/D-072 are packaged/submitted as1.0.0(5) using existing frozen signing/preview environment and owner-only scope; actual IPA checks pass. Apple availability and phone acceptance remain separate; current status in `evidence/avatar-states-delivery-20261110.json` supersedes the earlier local-only/no-package state below, not its test limitations.

## Delivered behavior

Sign-in/Sign-up use a white card, subtle neutral edge/shadow and small blue accent, without blue footer/button glow. Login/registration/reset password fields have an initially masked48pt eye toggle that preserves the controlled value, handler and input identity; submitting disables it. Signup confirmation uses success rather than error color.

Shared static feed/list/detail skeletons announce loading while shapes are hidden from accessibility. Empty means a successful empty read, not loading/error/missing capability. Error feedback has a44pt explicit read-only retry and compact partial-failure variant. Busy primary actions expose disabled/busy state; original like counts never gain a loading marker. Public-feed refresh failure and deliberate retry retain the last snapshot. Private chat/group failures continue their existing permission-driven clearing/hiding rules.

Focused reads stop waiting after20s, clear their timer on disposal, settle once and ignore late/old-account results. This does not cancel underlying writes or prove rollback. Real cover/detail/chat photos share a neutral placeholder,20s image deadline and independent retry. Changed URI resets state; retry stops the enclosing card tap and never republishes/sends. Chat image retries refresh authorized signed URLs and retain memory/none cache; null URL is failure, not endless loading. Original full-size post viewer retains its dark retry/zoom/safe-area/close behavior.

Existing frozen request IDs/content and single-flight are retained. Unconfirmed comments/publications/chat sends use pale-yellow notices and read-only checking, preserving inputs rather than automatically resending. Definite form failures use pale red. Ordinary confirmed comment/like success remains updated content/control. Draft and Saved Comments retain explicit compiler retry invalidation; draft deletion has an immediate ref lock against double taps.

## Route audit

| Route family | Reviewed local state path | Later device check |
| --- | --- | --- |
| Home | Feed skeleton, successful-empty gate, compact refresh/interaction failures, retained snapshot, real-media retry | Cold launch, refresh/swipe/image tap arbitration |
| Community / Person | List/read failure/empty, public identity/content, no invented counts | Narrow cards, return and live visibility |
| Search / Topic | List skeleton, query retention, error/empty separation and read retry | Keyboard search/scopes/navigation |
| Post / comments / Edit | Detail/image states, partial discussion failure, uncertain receipt/reload, preserved composer and dirty edits | Root/reply writes, keyboard/long-press, actual counts/save/reopen |
| Publish entry / Compose Post / Compose Event | Source errors retain selection; account/draft/options reads, explicit publishing/check-result label and uncertain notice | Camera/album permission, crop, actual publication and multi-step recovery |
| Drafts | Auth-loading gate, skeleton/deadline, compiler-safe retry, confirmed delete/ref lock | Relaunch/local image restore; delete only an approved disposable draft |
| Messages / fallback / activity details | Shared state styles, no managed-inbox empty during loading; private pagination/clearing guards retained | Unread/swipe/pin/pagination and real recipients |
| Direct Chat / Event Chat | Initial read states; explicit uncertain send/read-back and retained draft/intent; private image missing/failure/retry; group permission clearing retained | Two-account media/post delivery, expired URL, weak network, mutual menu and membership changes |
| Profile / Edit / Avatar Setup | Shared load/failure, preserved edits, explicit save, selected-photo removal/canonical reconciliation and private collection gating | Real save/reopen/company visibility/photo choice and mixed-version avatars |
| Sign-in / Forgot / Reset | White-first login, eye toggle, operation labels/busy, failed-login value retention and confirmation color | Autofill/caret, actual email links, keyboard and safe areas |
| Settings / legacy Resource | Existing confirmed sign-out failure, factual read/retry/not-found retained | Owner sign-out/back/deep-link layout |
| Image editor / full-size viewer | Existing original-image retention on processing failure; shared preview placeholder; zoom/retry/close retained | Native export/crop/rotate/cancel and close targets |

Route aliases delegate to the reviewed shared controllers; layouts retain navigation/safe-area ownership. No destination is added. This is a source/controller review, not a claim that every route has a new live visual test.

## Evidence and limits

- Full Node suite: **412 passed,0 failed,0 skipped**, `/tmp/seaxx-states-tests-final-20261110.log`. Existing simulated SDK timeout/lost-response/same-intent tests included. First sandboxed loopback listeners failed; the permitted local-only rerun passed without hosted accounts/messages.
- New actual component-function/element checks with explicit hook/native/transport boundaries cover password masked/visible/value/input identity and busy toggle; image fail/retry/ready/source-key reset/deadline; failed login input retention/single-flight; successful signup notice. These are not physical input/live-browser tests.
- Focused-read tests cover cancellation, account/focus isolation, success/missing/errors, refresh retention/single-flight, deadline settlement/late suppression/cleanup. Shared controls check44pt retry, busy lock and skeleton accessibility.
- Final type/lint and iOS JS export receipts: `evidence/experience-states-20261110.json`. Expo compiler/export is not native installation.
- Prior localhost preview was denied by browser policy; no alternate browser/endpoint workaround or current live Web/phone visual pass/screenshot is claimed.

No migration/permissions/telemetry/dependencies or real login/email/profile Save/upload/publication/interaction/report/delete, native build/upload or public rollout. Current TestFlight predates this work and D-071. Native keyboard/autofill/safe-area/gesture competition, real weak networks, durable local media and avatar compatibility remain trial checks.

General Auth waits and initial post/event multi-step creation retain existing transport/transaction limits. The focused-read deadline is not a global write timeout, rollback guarantee, idempotent initial-post creation, cloud draft sync or orphan cleanup. V1 archive is unchanged.

API references: [Expo57 Image](https://docs.expo.dev/versions/v57.0.0/sdk/image/), [React Native0.86 TextInput](https://reactnative.dev/docs/0.86/textinput), [accessibility](https://reactnative.dev/docs/0.86/accessibility).
