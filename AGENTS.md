# ChatGPT project context

This directory is a local mirror of the ChatGPT project “电商app”.

- Treat every file under `sources/` as read-only reference material.
- Do not edit, rename, move, or delete synced project files.
- These files may be replaced the next time a task is created from this ChatGPT project.


## Before Making Product or Code Changes

Read these product sources of truth:

- `docs/PRODUCT_OVERVIEW.md`
- `docs/MVP_SCOPE.md`
- `docs/INFORMATION_ARCHITECTURE.md`
- `docs/DESIGN_PRINCIPLES.md`
- `docs/DECISIONS.md`
- `docs/CHANGELOG.md`

The English files under `docs/` are the implementation-facing specifications. The files under `docs/zh-CN/` communicate the same approved direction to management in concise business language.

If the two versions appear inconsistent, do not silently choose one. Identify the conflict and update both versions after the intended product decision is confirmed.

## Product Priorities

1. Mobile-first usability.
2. Simple, quickly understandable task flows.
3. Useful information discovery and retention.
4. Credible resource discovery.
5. Strong search and tagging.
6. Connections among content, people, companies, and services.

## Scope Rules

- Follow `docs/MVP_SCOPE.md`; do not introduce major features that conflict with it.
- Treat items under `Open Decisions` in `docs/DECISIONS.md` as unresolved. Do not invent a permanent product decision.
- When an implementation detail is ambiguous, prefer the smallest reversible solution that supports the approved MVP.
- Do not add chat systems, complex gamification, marketplace payments, full social-network mechanics, or desktop-first layouts without explicit approval.
- Do not imply that a provider is verified, endorsed, rated, or safe unless an approved product process and supporting data exist.
- Do not choose a technology stack unless the current task explicitly asks for that decision.

## Documentation Discipline

Keep the app, code and documentation lean:

- Solve the current need with the smallest clear implementation. Do not add speculative features, abstractions, UI copy or documentation.
- Remove confirmed-unused local code, assets and redundant explanations after checking references and relevant tests. Do not equate “not seen in use” with unused.
- When direction changes, replace the affected current specification in place. Do not stack correction paragraphs or preserve obsolete alternatives in current guidance.
- Archive only important product decisions, releases, migration/security approvals and essential verification evidence. Routine experiments, intermediate failures and minor visual changes do not need permanent narratives.
- Keep synced `sources/`, immutable release archives, applied migrations, user data, recovery paths and permission boundaries intact. Deleting or changing those still needs its own appropriate authority.

When an important product decision changes:

1. Add or update the decision in `docs/DECISIONS.md`.
2. Record the product-level change in `docs/CHANGELOG.md`.
3. Update any affected English specification.
4. Update the corresponding management-facing file under `docs/zh-CN/` so the two document sets remain aligned.

Keep `DECISIONS.md` focused on accepted constraints and their rationale. Keep `CHANGELOG.md` concise: outcome, significant impact and a link to evidence when needed. Current product summaries describe the current product, not the development chronology.

## Delivery Stage

MVP v1 is recorded as the accepted baseline. Current work is bounded Phase 2 discovery and normal-use refinement; see `docs/README.md` for implementation, Dev activation and delivered-build status. Do not confuse local checks or migration activation with phone acceptance or public-release approval. Unresolved ranking, provider-verification, business-model and future-service questions remain open.
