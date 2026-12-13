# Initial Taxonomy and Fields

> Implementation-facing specification  
> Status: Legacy storage compatibility plus revised social publishing direction  
> Updated: 2026-10-11

## Classification Model

Current D-073 (2026-11-10) extends optional body tags with local exact/alias suggestions and bounded active-prefix lookup, without topic selection. Selected spaced labels retain parser hints through local drafts; only actual body tags enter canonical persistence. Search/Topic may show real seven-day discussion/author aggregates; exact Dev migration/minimal collection was separately approved/activated with read-only checks, native/genuine-use acceptance pending. Earlier deferred-suggestion/heat notes below are superseded for this slice; see `DISCOVERY_AND_COMMERCIALIZATION.md`.

D-056 authoring tools remain optional body helpers, not new categories: cursor # insertion, public-user/post references with stable UUIDs and editable recruitment/collaboration hashtags. Explicit publication/owned Save encodes restricted app links in the existing body; local drafts retain ranges/IDs. No new attachment field or grants. Manual city selection inserts public text only, not structured location/GPS/Local consent; canonical Event facts remain unchanged.

The existing database stores:

1. exactly one content type;
2. exactly one primary topic;
3. zero or more optional suggested or user-defined metadata tags;
4. optional links to relevant people, organizations/providers, tools, or events.

These are compatibility fields, not pre-writing decisions. D-054 removes topic selection/hints and independent tag inputs. Default/derive title/content type; the existing configured topic is hidden storage compatibility only, not semantic classification. Editing preserves the original topic. User-authored body hashtags supply optional tag associations; do not append internal topic/type to reading labels. No schema migration or existing-post rewrite is needed.

At the product level, users may freely express an experience, question, need, collaboration opportunity, resource offer, or general update in the same composer. These intents do not require separate boards or permanent storage enums during initial validation.

## Content Types and Fields

Common storage fields for published posts:

- authenticated author profile;
- content type;
- title;
- body or structured event summary;
- primary topic;
- publication status and timestamps.

| Content type | Additional MVP requirement | Optional structured context |
| --- | --- | --- |
| Experience / general post | Default compatibility type for open community posts | platform, region, industry, related organization/tool, outcome summary |
| Question | Clear question title and problem context in body | platform, region, industry, attempted approach |
| Pitfall / lesson | Lesson or recommended action included in body | platform, region, industry, related organization/tool |
| Industry update | Source URL and source publication date | affected platform, region, industry, effective date |
| Resource recommendation | Linked resource/organization/tool and relationship disclosure | use case, region, intended customer, limitations |
| Event | Linked canonical Event record | editorial note, intended audience, related topic |

Relationship disclosure for resource recommendations uses a controlled value such as customer/user, employee, founder, partner, sponsor, no direct relationship, or other disclosed relationship. It is context, not verification.

## Initial Primary Topics

Use a small controlled list for the MVP:

1. Platforms and marketplaces;
2. Retail and distribution;
3. Marketing and growth;
4. Warehousing and fulfillment;
5. Logistics and customs;
6. Tax and finance;
7. Legal and compliance;
8. Product, localization, and category operations;
9. Recruiting and team;
10. Payments;
11. Software and tools;
12. Events and industry networking.

The display labels may be refined with seed users. Stable identifiers must not depend on translated display text.

## Optional Tag Dimensions

Only create tags needed by real seed content.

- Platform/channel: Amazon, TikTok Shop, Shopify, Walmart, Costco, DTC, wholesale, and others supported by evidence.
- Region/market: country, state/province, and metro-level values needed by the initial supply.
- Industry/category: consumer categories represented in the seed network.
- Business function: operations, marketing, growth, supply chain, finance, legal, hiring, product, and management.
- Business stage/customer fit: only values used by approved resource matching.

Users write optional `#标签`/`＃标签` directly in the body (D-054); `#其它` is an ordinary label. Recognize complete letter/number/underscore/hyphen tokens, excluding URL fragments and inline/fenced code. Known spaced legacy labels remain whole labels when matched. NFKC/case normalization deduplicates associations without rewriting body text. Existing five-tag and 1–30-character bounds remain: over-limit labels explicitly reject submission, not silently truncate. Related-tag recommendations and real popularity display are future work with algorithms/counting/retention undecided.

Owned editing loads stable associations and locally appends missing labels as body hashtags, including retained inactive labels. Opening performs no save; loading failure blocks Save to avoid loss. Explicit Save derives the tag set from the body and atomically saves changed associations with text, retaining the internal topic and unchanged inactive IDs. Inactive tags are not reactivated or offered on other posts.

Custom labels resolve to existing active canonical tags where possible, otherwise to `dimension = custom` tags through a narrow owner-scoped function. No client catalog-write grant is added, inactive labels are not reactivated, and existing post-tag search triggers cover custom metadata. Custom tags are excluded from the default suggested catalog to avoid unbounded clutter. Cloud persistence requires `202610070001_custom_post_tags.sql`; moderation/rate controls require further work before public release.

Ordinary-post intents use explicit body `#招聘` and `#寻求合作` (D-044/D-054), with no dedicated shortcut row. Both are optional/removable within the same five-tag total. Reuse active matching tags or the existing custom-label path, not a new enum/migration. Intent tags lead displayed labels, open D-055 actual-tag collections and remain globally searchable; keywords alone never assign them. These labels do not establish a verified business, job system or dedicated board.

## Legacy Resource Categories

1. Warehousing / 3PL;
2. Logistics / customs;
3. Tax / accounting;
4. Legal / compliance;
5. Marketing / growth;
6. Platform services;
7. Retail / distribution;
8. Recruiting / HR;
9. Payments / finance;
10. Software tools;
11. Events / communities.

These remain available for legacy records and search migration. They are not primary navigation or required publishing choices. These are discovery categories, not ratings or endorsements.

## Legacy Resource List Filters

If legacy resource discovery is retained, expose only filters with sufficient data coverage:

- category;
- region or service coverage;
- supported platform/channel;
- industry fit;
- intended customer;
- language.

The first UI may show category and region prominently and place the remaining filters behind a single additional-filter action.

## Provider Detail Fields

### Required to publish an MVP provider profile

- canonical organization name;
- provider/resource category;
- concise service summary;
- at least one service offering;
- at least one region or coverage statement;
- intended customer description;
- information source;
- last-updated timestamp.

### Optional when supplied

- supported platforms/channels;
- industries served;
- languages;
- customer-size or operating-fit details;
- related public people;
- related public content;
- website and external contact methods;
- public logo.

### Prohibited without a later approved process

- verified or certified badges;
- star ratings or aggregate scores;
- “best,” “trusted,” “safe,” or platform-endorsed claims;
- untraceable recommendation counts;
- hidden pay-to-rank placement.

## Display Language

Use factual labels such as:

- self-managed profile;
- information provided by the organization;
- administratively entered from a named public source;
- last updated on a specific date;
- related public content;
- intended customer or service coverage.

These labels describe provenance and fit; they do not imply verification.
