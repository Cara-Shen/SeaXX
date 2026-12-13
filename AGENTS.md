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

## Working Rules

These apply to every agent.

Roles
- By default Claude drafts plans and reviews, and Codex implements. The user can assign planning, implementation or review to either agent. When work passes from one agent to another, the agent handing off states the goal, scope and acceptance checks; the receiving agent reports any deviation instead of silently changing scope.

Accuracy
- Verify before you assert: read the relevant file, migration or doc before describing how something works. If you could not verify something, say "unverified" or ask. Never invent APIs, table columns, env vars, routes or file paths.
- Before writing a Supabase query or schema change, confirm tables, columns and RLS in `mobile/supabase/migrations/`. Local migrations show what the code expects, not what is live: before claiming a migration is active in Dev, check its activation record in `docs/evidence/` or run a read-only check against that environment.
- For Expo and React Native APIs, follow `mobile/AGENTS.md`: use the versioned docs, not memory.
- Cite `path:line` for review findings and key technical claims.

Ambiguity
- For ordinary implementation details, follow the Scope Rules: choose the smallest reversible option and state the assumption briefly. Ask first only when the readings would change user-visible behavior, data access or permissions, or the task's scope. Say so when a simpler approach exists.

While coding
- Change only what the task needs. Do not reformat, refactor or "improve" adjacent code; match the existing style.

Done means verified
- Choose checks that fit the change, read their output, and report what ran and the result. If a check was not run, say so.
  - Mobile code, in `mobile/`: `npm run check` (typecheck and lint) plus the affected tests, e.g. `node --experimental-strip-types --test tests/<name>.test.mjs`. Use `npm test` for a full regression run.
  - Bugs that only reproduce on a device or network: stable reproduction steps or device logs.
  - Docs, rules and links: check the content and that every referenced path exists.
- For handoffs that span several files, write the plan as `step → verify: check` and list the expected files.
- For bugs, follow `.agents/skills/systematic-debugging/SKILL.md`.

## Documentation Discipline

Keep the app, code and documentation lean:

- Solve the current need with the smallest clear implementation. Do not add speculative features, abstractions, UI copy or documentation.
- Within the area your task touches, remove confirmed-unused local code, assets and redundant explanations after checking references and relevant tests. Do not equate “not seen in use” with unused. Report dead code found elsewhere instead of deleting it in an unrelated task.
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
