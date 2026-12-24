# MVP Data Model

> Implementation-facing specification  
> Status: Existing baseline plus approved social-model extension | Updated: 2026-10-12

The checked-in implementation lives in `mobile/supabase/migrations/`. It contains the earlier content/resource baseline and canonical events. The revised prototype reuses posts, profiles, events, comments, saves, and search. Production conversations, messages, follows/connections, event participation, blocking, and notifications still require a reviewed migration before release.

## Modeling Principles

**D-073 extension,2026-11-10 (approved/active in Dev; read-only checks passed):** `discovery_exclusions` has an operator-only optional profile/post target (exactly one); `post_view_windows` has one private actor/post row with a short-lived ticket, latest start/count and30-day logical expiry; `post_view_totals` has one aggregate per post. All use RLS with no client raw-table grants; actor-derived begin/confirm and bounded visible aggregate functions form the API. No old row/schema ownership changes, event history, guest identifier, ad profile or backfill. Local draft `tagHints` is a bounded parser-only field, not a server tag association. Full contract/retention caveat, other-environment authority and remaining native/genuine-use acceptance: `DISCOVERY_AND_COMMERCIALIZATION.md`; pending acceptance in `PROGRESS.md`.

1. PostgreSQL tables are the source of truth; feeds, directories, and search indexes are derived read models.
2. People and conversations are first-class product entities.
3. Existing company/provider records remain canonical but no longer require a primary Resources surface.
4. Events have one canonical record even when presented as posts or resources.
5. Explicit join tables preserve referential integrity for important relationships.
6. Public visibility, ownership, moderation state, and attribution are stored explicitly.
7. Search and display labels may evolve without rewriting canonical identity records.
8. Messaging membership and access must be enforced in PostgreSQL/RLS, not only in the client.

## Core Relationship Map

```mermaid
erDiagram
    AUTH_USER ||--o| PROFILE : owns
    PROFILE }o--o{ ORGANIZATION : membership
    ORGANIZATION ||--o| PROVIDER_PROFILE : may_extend
    PROFILE ||--o{ POST : authors
    PROFILE }o--o{ PROFILE : follows_or_connects
    POST }o--|| CONTENT_TYPE : has
    POST }o--|| TOPIC : primary_topic
    POST }o--o{ TAG : tagged
    POST }o--o{ ORGANIZATION : references
    POST }o--o{ PROFILE : references
    POST }o--o{ TOOL : references
    POST }o--o{ EVENT : references
    EVENT }o--|| ORGANIZATION : organized_by
    EVENT ||--o| CONVERSATION : may_have
    CONVERSATION ||--o{ MESSAGE : contains
    PROFILE }o--o{ CONVERSATION : participates
    PROFILE ||--o{ MESSAGE : sends
    PROFILE ||--o{ COMMENT : writes
    POST ||--o{ COMMENT : receives
    PROFILE }o--o{ POST : saves
    SEARCH_DOCUMENT }o--|| POST : may_project
    SEARCH_DOCUMENT }o--|| PROFILE : may_project
    SEARCH_DOCUMENT }o--|| ORGANIZATION : may_project
    SEARCH_DOCUMENT }o--|| TOOL : may_project
    SEARCH_DOCUMENT }o--|| EVENT : may_project
```

The final SQL should use explicit nullable source keys or maintained source tables with database constraints. Do not implement unconstrained string identifiers as a substitute for foreign keys.

## Company and Event-Group Extension — SeaXX Dev activated 2026-10-09

D-042 uses `profile_company_details(profile_id, name, is_public)` with 120-character/blank-private constraints, owner-only raw reads and a public-safe projection requiring active public profiles plus opt-in. `update_profile_with_company(jsonb)` checks the authenticated active owner, whitelists editable profile fields and commits both records atomically; no direct client company writes. This is self-description, not a canonical organization, verified employment or membership permission.

D-043 uses `event_groups(event_id PK)`, `event_group_members(event_id, profile_id, status, last_read_seq)`, `event_group_messages(id, seq, event_id, sender_id, client_token, body)` and `event_group_reports`. Events must remain published. Group-row locks serialize join/leave/removal/send/read/report. Private RLS gates history/active-member reads; read cursors are not directly exposed and reporter-only reports have no client write grants. Members may see active member/sender names even if the corresponding full profile is private, never private profile/contact fields. Sender/token uniqueness, exact payload confirmation, monotonic read cursors and 50-row history/catch-up/member/inbox pages are enforced server-side. Direct blocks remain separate. Group message/member Realtime events are refresh hints; revoked clients revalidate on focus/foreground and every 15 seconds in foreground, then clear local history. This cannot erase content already downloaded.

Migrations `202610090002_profile_company.sql` and `202610090003_event_groups.sql` were applied together to **SeaXX Dev** after separate action-time approval in an explicit transaction on 2026-10-09. Activation checks confirm five RLS tables, intended seven-function grants/fixed search paths, private member cursors and two group Realtime publication tables; all new tables were empty at that checkpoint and original fingerprints/counts matched. A later approved Web QA batch retains company/group/member rows/messages/reports **1/1/2/2/1**: blank/private company, B active/C removed, two texts and one reporter-private submitted report. Basic exchange/automatic synchronization/unread/reload/leave-rejoin/removal access pass; removed self-rejoin is rejected in a rolled-back RPC check. Original data fingerprints match expected exclusions. Other environments need activation; exclusive Realtime transport, native/weak-network/concurrency and moderation staffing remain gates. Group text is operator-readable, not end-to-end encrypted; no durable offline cache, push, automatic cleanup or retention policy is added.

## Canonical Entities

### Social aggregate extension (D-053, locally prepared)

`profile_social_counts(uuid)` returns only `following`, `followers`, `received_likes`: stored outgoing/incoming follow-edge counts and current likes on published authored posts. This is one consistent read, not a stored counter. Active public profiles permit anonymous/authenticated totals; active private profiles permit only their owner. Other targets return null. Raw follow/like RLS and grants stay actor-scoped; no names, saves, drafts or contacts are returned. An index on `profile_follows.following_id` supports incoming counts. `202610120003_profile_social_counts.sql` and guarded one-off activation are prepared, with separate SeaXX Dev approval pending; no hosted interactions or account-number migration are authorized by preparation.

### `profiles`

Public or semi-public product identity linked one-to-one with `auth.users`.

D-051 prepares `profiles.account_number`: non-null text with a unique constraint, seven digits including leading zeros, `0000000` reserved. It is a public lookup label, not a replacement for immutable `profiles.id` or a credential. A server-only non-cycling sequence allocates `0000001`–`9999999` atomically; gaps are allowed and exhaustion fails. The insert trigger ignores supplied numbers and fills only blank names with `xx_<number>`; current update guards and column privileges prevent client changes. Name editing and all existing UUID foreign keys remain unchanged. Future custom public-number changes need a controlled uniqueness-checked flow and decisions on format/reuse/auditing; they must never cascade identity changes.

Migration `202610120002_account_numbers.sql` is locally prepared/tested, not hosted. It proposes backfilling all existing profiles without rewriting display names or Auth metadata, reserving the matching first eight numbers for the exact approved numbered seed batch and refusing partial/changed copies. Hosted backfill/activation awaits separate owner confirmation. Existing profile SELECT/RLS governs the added non-secret column; no number update/sequence privilege is granted to clients. `account_numbers_enabled()` exposes only a boolean to registration. Registration fails closed before Auth submission while this capability is absent; optional Profile/Person number reads tolerate only missing-schema conditions, not network errors. Existing search ranking, number-based login and new admin dashboards are outside this slice.

Core fields:

- `id`, `user_id`;
- `display_name`, optional avatar and bio;
- role/title, region, industry, expertise summary;
- profile visibility and lifecycle status;
- created and updated timestamps.

External contact methods should use a separate table so each value has its own type, visibility, and consent state.

Optional photo storage uses existing `profiles.avatar_path` (nullable), never a persisted signed URL. The `202610090001_profile_avatars.sql` migration creates an independent private `profile-avatars` bucket: owned immutable paths, JPEG/PNG/WebP ≤5 MiB, owner-only candidate reads and current-photo reads for active public profiles. A trigger rejects new non-null paths without an existing owned object. Clients cannot overwrite/delete these objects. Signed URLs expire after 120 seconds; replacement or visibility changes do not instantly revoke already issued URLs. Old/orphan objects remain private, not erased; retention/cleanup, moderation and server-side image/metadata processing need a separate policy before public release. Client signature sniffing is not a full decoder or hosted upload validation. Applied with separate owner approval to SeaXX Dev on 2026-10-09. After separately approved post-fix Web upload and default restoration, Cara's saved path is null again. Current profile references/avatar objects/all files are 0/2/4; owner/other authenticated/anonymous avatar-row reads are 2/0/0. Both immutable QA PNGs remain intact; other profile fields and content/chat counts are unchanged. Mounted Web default→QA and QA→default rendering pass without reload; actual HTTP signed-link expiry, photo replacement/failure/native checks and other environments remain pending, tracked in the completion plan.

### `organizations`

One canonical identity for brands, companies, service providers, platforms, communities, and other organizations.

Core fields:

- `id`, `name`, `slug`, short description;
- headquarters or primary region where relevant;
- website and public logo;
- record source, lifecycle status, and last reviewed/updated time.

Use `organization_roles` for roles such as `brand`, `service_provider`, `platform`, `community`, or `other`. Avoid a single permanent enum column when multiple roles may apply.

### `organization_memberships`

Connects people to organizations with role/title, start/end dates where useful, and public-display consent. Membership does not imply that the platform verified employment.

### `provider_profiles`

Optional one-to-one extension for an organization that offers services.

Contains provider-specific summary and customer-fit information, not a duplicate name or company identity.

Related tables hold:

- service categories and service offerings;
- regions or coverage areas;
- supported platforms/channels;
- industries served;
- intended customer attributes;
- languages;
- external contact methods;
- record source and update state.

### `posts`

Common fields:

- author profile;
- compatibility content type;
- title and body, with title allowed to be derived by the client;
- one stored primary topic, which the client may default when the user does not choose one;
- publication status: draft, published, hidden, removed;
- published and updated timestamps;
- source or disclosure fields where required by type.

Use explicit join tables for tags and referenced profiles, organizations, tools, and events.

The public composer should not require users to understand these storage classifications before writing.

### `events`

Canonical facts:

- name, summary, organizer organization;
- start/end timestamp and timezone;
- online, physical, or hybrid format;
- venue/address or online location metadata;
- region, registration URL, lifecycle status and organizer cancellation time (`events.cancelled_at` in the build 12 migration). Cancellation is independent of publication and closes admissions and links.
- source and last-updated time.

An Event-type post references an Event record and adds editorial presentation. Search and Resources reference the same Event.

An Event may own one lightweight group conversation under D-043's explicit organizer enablement/member join rules. RSVP and public participant visibility remain open decisions.

### `conversations`, `conversation_members`, and `messages` (required extension)

The production messaging model should separate conversation identity, membership, and message history.

- `conversations`: direct or event conversation type, optional event reference, creator, status, timestamps;
- `conversation_members`: conversation/profile pair, membership role, joined/left time, last-read position, mute/archive state;
- `messages`: conversation, sender, body or supported attachment reference, created/edited/deleted state;
- blocking/reporting tables or explicit relationships that prevent unauthorized conversation access.

RLS must allow only active members to read a conversation or its messages. Event visibility alone must not automatically grant message access.

### `profile_relationships` (required extension)

Stores follow or mutual-connection state after the product chooses one or both models. Avoid deriving relationship state from messaging alone.

### `tools`

Canonical record for a software product or practical industry tool that is discoverable as a resource but is not adequately represented as a provider organization.

Core fields include name, description, website, owning organization where known, supported use cases, platforms, source, and lifecycle status.

## Content and Engagement

### Controlled classification

- `content_types`: six approved values managed as seed data.
- `topics`: controlled primary topic vocabulary.
- `tags`: optional suggested metadata with platform, region, industry, channel, or function dimensions, plus user-defined `custom` labels (D-035). Custom labels resolve/reuse canonical IDs through an owner-scoped function, not direct catalog writes; existing post-tag search projections apply unchanged. `其它` is a custom tag, not a new primary-topic board.
- `post_tags`: many-to-many.

### Engagement

- `comments`: authored, timestamped, moderation-aware public discussion. The build 12 migration records author deletion in `comments.author_deleted_at`. Normal reads exclude deleted text. Only the thread projection can include a masked root for visible replies.
- `saves`: unique profile/post relation.
- `reports`: reporter, target, reason, status, and administrative resolution metadata.

D-045 reuses `reports` for ordinary posts through `post_reports_enabled`, `submit_post_report` and `read_post_report` (prepared migration `202610110001_post_reports.sql`, not activated). The server fixes reporter from Auth, `community_post`, initial status and published/public target checks. The client UUID is the immutable retry identity; exact payload retries recover one receipt without replacing operator status. Owner-only SELECT remains; direct client INSERT/UPDATE/DELETE are revoked. No public report reason/count, automatic penalty or new admin client is added. Authorized operators use the existing privileged backend; staffing/retention remain open.

D-046 adds nullable `posts.cover_style`, constrained to `paper/note/collage/pool`; null is stable title-derived Auto. Prepared migration `202610110002_post_cover_styles.sql` does not change existing rows or RLS ownership. A selected style is confirmed in the initial owned draft before publishing; capability failure prevents the draft. Optional read projection preserves old-environment compatibility. It is presentation metadata, not a generated media file, external AI output, classification or new storage upload.

Counts displayed in feeds should be derived or cached; they are not independent sources of truth.

## Legacy Resource Directory

Do not create a new duplicate `resources` master table. The current derived directory may remain for migration compatibility and search while Resources is removed from primary navigation.

Create a derived `resource_directory` read model or typed query over:

- organizations with provider profiles;
- eligible expert profiles;
- tools;
- events.

Each result retains its canonical entity type and ID. Resource-specific filters come from the subtype's structured relationships. Detail routes open the canonical entity and its related public content.

## Search Read Model

`search_documents` is a replaceable projection with:

- canonical entity type and ID;
- title, summary, and normalized searchable text;
- content type or resource category where applicable;
- primary topic and facet identifiers;
- region, platform/channel, industry, language, and customer-fit facets where applicable;
- publication, visibility, and moderation status;
- published/updated timestamps;
- explicit ranking inputs such as editorial priority or profile completeness.

PGroonga indexes the text fields. Typed database functions return results for global, topic, and resource search modes. The client must not assemble cross-entity ranking by independently querying every canonical table.

## Ownership and Moderation

- All authored records store an owner or author.
- Organization management requires an explicit membership/permission record.
- Provider self-management is labeled as self-managed, not verified.
- Public records retain their information source and update time.
- Hidden and removed states remain distinguishable for audit and restoration.
- Service-role operations remain outside the mobile client.

## Required Before Social MVP Release

- conversation, membership, and message tables with RLS;
- realtime subscription and delivery semantics;
- unread/read state and notification preferences;
- blocking, reporting, and moderation access;
- event participation and event-chat membership rules;
- selected follow or mutual-connection model.

## Deferred

- provider verification and evidence review;
- ratings and review aggregation;
- recommendation endorsements;
- transactions, bookings, and payments;
- advanced personalized ranking.
