# ADR-002 — MVP Backend and Search Platform

- **Status:** Accepted
- **Date:** 2026-10-01
- **Decision owners:** Product and implementation

## Context

The product connects content, people, companies, providers, topics, tags, and events. Those relationships are not incidental: they power discovery, contextual resource evaluation, profiles, and blended search. The first client is an Expo/React Native iOS app, with Android planned later. The MVP needs authentication, structured relational data, user-managed media, understandable permissions, multilingual search, and low operational overhead.

## Decision

Use Supabase for the MVP backend:

- hosted PostgreSQL as the canonical system of record;
- Supabase Auth for account authentication;
- Supabase Storage for user-managed images and files;
- PostgreSQL Row Level Security and explicit grants for client-facing authorization;
- Supabase Data API and database functions for approved client operations;
- checked-in SQL migrations as the authoritative schema history;
- PGroonga for initial Chinese/English full-text search;
- Edge Functions only for privileged operations, webhooks, or trusted integrations that cannot safely execute through client-scoped database access.

Do not place database passwords, service-role keys, or third-party secrets in the mobile application.

## Why Relational Data

The approved product model needs durable many-to-many relationships:

- content to topics and tags;
- content to companies, providers, people, and events;
- people to organizations and expertise;
- resources to categories, regions, industries, and customer fit;
- user ownership, saves, comments, reports, and moderation actions.

PostgreSQL can enforce these relationships and constraints directly. Firestore remains useful for document-oriented and realtime workloads, but its document/collection model would shift more denormalization and cross-document consistency into application code for this product.

## Search Architecture

Create a derived search-document model rather than querying every source table independently from the client.

```text
Canonical tables
├── posts
├── profiles
├── organizations
├── resources
├── topics / tags
└── events
        │
        ▼
derived search_documents
├── entity_type
├── entity_id
├── title
├── summary
├── normalized searchable text
├── topic / region / category facets
├── publication and moderation state
└── simple explicit ranking inputs
        │
        ▼
PGroonga index and typed search function
```

The search index may be a maintained table or another PostgreSQL structure selected during schema design. It must be reproducible from canonical records. Search functions should return typed entities, simple relevance, and facets needed by global, topic, and resource modes.

Do not build opaque personalization for the MVP. Start with understandable keyword matching, filters, recency where relevant, and explicit editorial or completeness boosts.

## Authorization Rules

- Public published content and approved public resource profiles may be readable by signed-out users if the product chooses that account state.
- Draft and owned content is accessible only to its owner and authorized administrators.
- Users may update only records they own or are explicitly authorized to manage.
- Moderation and administrative writes run through trusted roles or server functions.
- Every exposed table, view, and storage bucket requires explicit grants and RLS review.
- Security policies must be tested alongside migrations.

MVP publishing requires an authenticated attributable profile. The database's `anon` role may still be used for explicitly public read access and must not be confused with anonymous publishing.

## Application Boundaries

- Mobile feature code calls typed repositories rather than scattering Supabase queries across screens.
- Database types are generated and checked into the client project.
- Route files and UI components do not contain authorization rules.
- Edge Functions remain small orchestration boundaries, not a second unstructured application backend.
- Search is a derived read model and never the source of truth.

## Alternatives Considered

### Firebase / Firestore

Strong mobile tooling, realtime support, offline support, and managed scaling. Not selected as the primary database because the approved entity graph and cross-type discovery model benefit from relational joins, constraints, and SQL-managed search documents.

### Custom AWS backend

Provides maximum infrastructure control. Deferred because it adds service selection, deployment, security, and operational work before the MVP proves its core user value.

### Supabase plus an external search service on day one

Not selected initially. A second data system would add synchronization and operational failure modes before corpus size and ranking needs justify it. The derived search-document boundary keeps a later move to Typesense, Meilisearch, OpenSearch, or another service possible.

## Risks and Mitigations

- **RLS mistakes:** require explicit grants, policy tests, and least-privilege review in every migration.
- **Direct-client coupling:** isolate database access behind typed repositories and database functions.
- **Chinese search quality:** validate PGroonga with realistic Chinese/English queries and seed data before committing to ranking behavior.
- **Vendor coupling:** keep canonical schema in SQL migrations, avoid proprietary logic where ordinary PostgreSQL is sufficient, and keep search derived.
- **Region choice:** choose a North American region near initial users before project creation; document data-residency needs because the selected region is operationally significant.

## Revisit Triggers

Reassess the search layer when measured corpus size, latency, typo tolerance, faceting, relevance experimentation, or analytics requirements exceed the validated PGroonga implementation. Reassess the backend platform only when compliance, scale, networking, or operational requirements cannot be met reasonably within Supabase/PostgreSQL.

## Official References

- Expo + Supabase: <https://docs.expo.dev/guides/using-supabase/>
- Supabase Row Level Security: <https://supabase.com/docs/guides/database/postgres/row-level-security>
- Supabase Auth: <https://supabase.com/docs/guides/auth>
- Supabase Storage access control: <https://supabase.com/docs/guides/storage/security/access-control>
- Supabase PGroonga: <https://supabase.com/docs/guides/database/extensions/pgroonga>
- Firestore data model: <https://firebase.google.com/docs/firestore/data-model>
