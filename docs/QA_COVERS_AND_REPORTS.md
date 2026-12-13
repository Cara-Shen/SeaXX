# Covers and post reports: grouped acceptance

> Updated 2026-10-12 | D-036 / D-045 / D-046 | SeaXX Dev activation verified; actual publication/report submission pending.

## Approved activation — 2026-10-12

- After explicit action-time approval for both named migrations and report permission changes, applied them in one transaction to SeaXX Dev `hvzsbfvbepvcmofinexr`, then notified PostgREST to reload its schema. The dashboard reports success. Reviewed repository consumers before revoking generic-report direct writes; direct/group report tables were not changed.
- Read-only schema/grant checks: four RPCs have empty search paths; report RPCs are security-definer, cover capability is invoker. Only authenticated clients have EXECUTE, not anon/PUBLIC. Reports retain RLS and reporter-only SELECT; authenticated/anon direct INSERT/UPDATE/DELETE are denied. The legacy INSERT policy remains but grants do not allow clients to use it. Cover metadata is nullable text, no default, constrained to paper/note/collage/pool; all 17 existing rows are null.
- Before/after counts remain 17 posts, 9 profiles, 2 events, 0 reports. Post fingerprints excluding only the newly added column, full profile fingerprints and full report fingerprints match. No existing post/profile/report rewrite, new report, upload, account or membership change.
- A rollback-only active-account role check returns true for both capabilities, null for an absent private receipt and zero own reports. Actual signed-in Web opens the non-owned QA post's report panel without an unavailable warning; synthetic reason enables Submit. Cleared the reason and closed without submitting, restored Home/8082 and closed the temporary SQL tab.
- Evidence: `/tmp/seaxx-activation-verified-20261012.png`, `/tmp/seaxx-activation-user-read-20261012.png`, `/tmp/seaxx-post-report-enabled-20261012.png`. Fresh 216/216 Node tests and type/lint pass; log `/tmp/seaxx-activation-20261012-tests.log`. No new real-write acceptance or manual moderation coverage is claimed. Other environments still require separately scoped activation.

## Delivered locally

- Four code-composed title covers: paper, note, collage, pool. Auto deterministically selects one from the displayed title; previews and stored-post rendering use the same rule. This is not AI scene generation or an exported bitmap file.
- Compact style selection and square enlarged preview. Photos take precedence; returning to a text cover retains the choice. Mode/tab return and preview close preserve the current draft; drafts remain account-scoped and in memory, not durable recovery.
- Ordinary-post report entry, 1–500-character reason, explicit submission, exact reporter/post/reason/receipt validation, read-only reconciliation and deliberate same-intent retry. Closing only collapses the panel. No automatic hiding, removal, punishment or author notification.

## One grouped activation boundary (executed for SeaXX Dev; retained for other environments)

Do not apply these migrations without action-time approval for SeaXX Dev `hvzsbfvbepvcmofinexr`:

1. `mobile/supabase/migrations/202610110001_post_reports.sql`: restricted report capability/submit/read RPCs; server-derived reporter; own-only receipt reads; revoke legacy direct report writes from client roles. Direct/group report tables are unaffected.
2. `mobile/supabase/migrations/202610110002_post_cover_styles.sql`: nullable four-value presentation metadata and authenticated capability check; existing owner/public post RLS remains authoritative. No existing-content rewrite or media upload.

Apply as one explicit transaction, then refresh the API schema and inspect schema/grants/read behavior without test writes. Review current generic-report consumers before the direct-write revocation. If hosted activation is unavailable, Auto/photo publishing remains compatible; selected styles explain that saving is unavailable rather than silently publishing a different cover. Reports show unavailable and disable submission.

Activation permission does not authorize actual QA publication/report submission, account changes, personal-image upload or member restoration. Confirm any real QA write separately as one exact grouped plan.

## Owner's later consolidated review

1. On Publish, enter a short title and body; try Auto and all four styles, enlarge/close, then switch tabs and dynamic/event mode. Original text and applicable cover choice should remain. Check a long title, not just a short one.
2. If useful during normal use, choose a photo and return to a text cover. The photo should be previewed as a photo; text-cover choices should not overwrite it. Actual phone picker/upload is not yet reverified by this batch.
3. After activation and a specifically approved test publication, verify the chosen style on Home, Person, Search and reload. Do not infer persistence from the local preview.
4. Open reporting on a non-owned QA post, type a synthetic reason, close/reopen and verify retention. Only submit a specifically approved QA report. An exact receipt/status should appear and be recoverable without an automatic second submission; the author/peer/anonymous client must not read the reason. Reporting must not silently hide/delete the post.
5. During later phone trial, check bottom safe area, keyboard open/close, text readability and preview closing. Web checks and an iOS export do not close these native items.

## Manual report handling, not an automatic moderation system

An authorized operator may inspect `public.reports` in the existing protected Supabase dashboard, filtering `reason_code = 'community_post'` and `status = 'submitted'`. Inspect only the report ID, target post, reason, status and timestamps needed for review. Do not add service credentials or report lists to the mobile app, or expose reasons to the author.

Review the target/context before deciding any response. Any report-status change or content/account action requires an independently authorized exact target/action; status is not a punishment trigger. Match the expected previous status, preserve the report identity, and use `resolved_at` only for terminal handling. A read-only review is not a resolved report. Staffing, response time, retention, appeals and broader abuse policies remain open decisions; this guide does not claim operational coverage.

## Evidence and limits

- `npm test`: 202/202 pass. Final log `/tmp/seaxx-batch-final-20261011-tests.log`; initial sandbox `listen EPERM` is resolved by local-port permission, not a production-code workaround.
- `npm run check`: final TypeScript/ESLint pass. No new dependencies.
- Separate actual-React local harnesses: Publish 22/22, reporting 14/14, existing post interactions 15/15. Native/Auth/navigation/repository boundaries are simulated except the reporting harness exercises the real repository with simulated RPC transport. These counts are not added to the Node count.
- Fresh isolated PostgreSQL fixtures `mobile/tests/post-reports.sql` and `mobile/tests/post-cover-styles.sql` pass the actual migrations with synthetic roles/minimal schema, then roll back; temporary server stopped. Not hosted Supabase/Storage/concurrency acceptance.
- Actual Web: four 390-point enlarged covers, 320-point long-title preview and input preservation; old-backend Home reads successfully fall back to Auto. At 320×700, report unavailable/disabled state is visible, document width 320, Close 44×44. No report or publication submitted.
- Screenshots: `/tmp/seaxx-cover-paper-390-20261011.png`, `/tmp/seaxx-cover-note-390-20261011.png`, `/tmp/seaxx-cover-collage-390-20261011.png`, `/tmp/seaxx-cover-pool-390-20261011.png`, `/tmp/seaxx-cover-long-320-20261011.png`, `/tmp/seaxx-post-report-320-20261011.png`, `/tmp/seaxx-cover-publish-components-20261011.png`.
- Final iOS export `/tmp/seaxx-cover-report-ios-20261011`; no native installation or phone acceptance. Temporary synthetic inputs cleared, viewport restored, Home/8082 preview retained; temporary harnesses stopped. No cloud/Auth/social/message/upload mutations.
