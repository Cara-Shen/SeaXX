# Community Cold Start Content Proposal

Prepared 2026-10-12. After separate explicit owner approval, the exact eight fictional non-login personas and 24 sample posts were imported into SeaXX Dev (`hvzsbfvbepvcmofinexr`) on 2026-10-12 local time. This does not change the approved MVP or authorize a public launch, additional imports or cleanup.

## Content prepared

`mobile/content/cold-start-20261012.json` contains eight explicitly fictional persona specifications, 24 complete sample posts and eight separate real-team opening drafts. Samples cover practical questions, operational scenarios, lessons, resource outlines, social introductions, recruitment/collaboration examples and event interest. The event-interest item is an ordinary question, not a canonical event with invented attendance details. The official-document reading prompt links to Shopify's test-order documentation, checked on 2026-10-12; this check date is not a policy publication date.

Bios and every sample body identify the fiction. Following D-050, the eight hosted names are `xx_0000001`–`xx_0000008`, without a sample marker in the nickname; the sealed source retains its historical labeled names. The eight imported Auth principals have no password, confirmed email, identity or session, and login is banned through 2099. Four existing text-cover style keys and current selectable city names are used. Photo briefs are suggestions for later owned/authorized photography, not uploaded images. No likes, follows, comments, chats, credentials, fake activity times, actual job vacancies or scheduled events are supplied. The eight real-team opening drafts remain local and unpublished.

The first D-049 rename to `xx·示例01`–`xx·示例08` is historical, recorded in `mobile/content/cold-start-20261012.name-update-receipt.json`. The owner's subsequent D-050 correction changed only those eight hosted display names and matching Auth display-name metadata to `xx_0000001`–`xx_0000008`. Current hosted-name evidence is in `mobile/content/cold-start-20261012.numbered-name-receipt.json`. That checkpoint's `xx` registration fallback is superseded by D-051's prepared server-numbered signup, which is not yet activated; all existing names remain preserved. Both atomic renames checked unrelated rows and function security before commit, retaining posts, manifests, login bans and credentials/session state. Do not replay any one-off transaction. The completed nickname rename alone is not global account-number allocation.

## Identification and later withdrawal

The D-050 names are display labels, not yet separate public account numbers. D-051 prepares a separate unique number column and proposes matching `0000001`–`0000008` for these eight while preserving their names and all UUID/batch manifests. Hosted number activation/backfill awaits owner confirmation; neither the sealed source nor a nickname alone proves an assigned account number.

The batch key is `seaxx-cold-start-20261012-v1`. Every sample persona/post has an exact UUID and `developer_batch` in the local pack; this field is not a database column. Each imported principal's restricted `auth.users.raw_app_meta_data.seaxx_seed` now stores the batch key, source hash, import timestamp and its exact post IDs. Visible disclosures remain in place; filenames, author names, tags and UUID prefixes alone are not cleanup selectors. The collision-checked transaction did not overwrite existing demo, QA or real-member records.

The original content pack is a sealed preparation snapshot: its `local_review_only_not_imported` status describes the preparation stage, not the current hosted state. Current evidence is in `mobile/content/cold-start-20261012.import-receipt.json`. Read-only verification matched all 8 profiles, 24 post bodies/metadata, 24 tag sets and 8 restricted manifests; old profile/post/comment/event row fingerprints and interaction counts were unchanged. Hosted totals are 17 profiles/41 posts, with 66 public search documents. Covers: paper 8, note 7, collage 5, pool 4. Web Home and a sample Detail display the imported content; this is not native acceptance.

Before withdrawal, inventory exact records and real interactions, preserve a backup and agree on visibility/retention. Prefer reviewing reversible unpublication first rather than destroying discussions; its actual effect on search, saves, direct links and group access needs assessment. Do not delete Auth users or posts with a cascading cleanup merely because the author is synthetic. Preserve real-member comments, saves, reports and private conversation history pending a separately agreed handling plan. Existing `demo_cleanup.sql` is a legacy destructive script, not a safe public-launch retirement workflow; its comments now flag that boundary. Neither it nor a new cleanup was executed.

## Proposed launch experiment

Start with the founders' existing North American Chinese-speaking ecommerce network, not many thin city/category pools. Invite roughly 15–30 real founding participants and aim for 20–30 useful authentic opening posts, adjustable to actual capacity. These are planning suggestions, not accepted success metrics or industry benchmarks. Real team identities may use nicknames while honestly disclosing team involvement.

Use the eight opening drafts as conversation starters after a real team member reviews and takes responsibility for them. Collect genuine questions, small experiences and daily work photos; publish recruitment, service offers and gatherings only when their owners/facts are confirmed. Reuse old community material only with consent and redaction, never scrape it or silently invent first-person authorship. No continuing official teaching-library obligation or new product area is introduced.

Release content gradually and have willing real members respond. Evaluate whether newcomers receive helpful replies and return to participate, rather than padding registrations or likes. Any assessment of private connections should rely on voluntary feedback or separately approved privacy-respecting aggregation, not reading private chats. No analytics implementation or scheduled automation is added.

Discourse recommends seeding interesting conversations, inviting friends/colleagues and maintaining visible staff participation. [Building a Discourse Community](https://blog.discourse.org/2014/08/building-a-discourse-community/).

Reddit recommends providing content visitors can interact with, welcoming members and relevant, permitted promotion; mass messaging is discouraged. [Growing your community](https://support.reddithelp.com/hc/en-us/articles/15484256976148-Growing-your-community).

## Review and activation boundary

The approved Dev import is complete; do not replay it. The pure SQL generator `mobile/scripts/cold-start-sql.mjs` rejects changed source content or existing target IDs and checks preservation before commit. Additional cloud creation/publication needs separately scoped approval of environment, exact accounts/posts, disclosures and import behavior. Public launch should use confirmed team/member identities and verified real needs, not silently relabel demo accounts as genuine users. Release operations and native acceptance remain separate.

Local content regressions: `cd mobile` then `node --experimental-strip-types --test tests/cold-start-content.test.mjs`. This checks identity uniqueness, disclosure, current taxonomy/cities/cover values, real-author review gates and absent synthetic engagement. It does not validate a database import or prove moderation coverage.
