# ADR-001 — Mobile Client Foundation

- **Status:** Accepted
- **Date:** 2026-10-01
- **Decision owners:** Product and implementation

## Context

The first Demo and validation cycle will prioritize iOS, but Android is a confirmed future target. The product owner is most familiar with React and has working familiarity with Swift. The MVP is primarily an information, search, publishing, profile, and resource-discovery application; no approved requirement currently demands an Apple-only client architecture.

## Decision

Use:

- React Native for the shared mobile application layer;
- Expo as the React Native application framework and native build integration;
- TypeScript for application code;
- Expo Router for file-based navigation and deep-linkable routes;
- Expo development builds rather than treating Expo Go as the product runtime;
- Swift through Expo Modules API or an isolated iOS adapter only for approved native requirements that lack an adequate shared implementation.

The first release target is iOS. Android compatibility is an architectural constraint, not a first-Demo completion requirement.

Use the current stable Expo-supported versions when the project is initialized. Record framework upgrades through normal dependency maintenance rather than pinning this ADR to a version number.

## Why This Fits

- The primary application language matches the product owner's strongest development experience.
- One shared client supports the confirmed later Android release.
- Expo provides a standard React Native project foundation, routing, native modules, and development-build workflows.
- Development builds allow native libraries and native configuration when the Demo outgrows Expo Go.
- Expo Modules API permits focused Swift and Kotlin modules without requiring the whole client to be rewritten natively.

## Boundaries

- Do not implement a second SwiftUI application in parallel.
- Do not add native code only to bypass ordinary React Native component design or state management.
- Keep platform-specific files behind explicit adapters and document why they exist.
- Do not treat Expo web as an approved full desktop product; desktop/web remains outside the current MVP direction.
- Backend, database, authentication, search, hosting, analytics, and content operations remain separate decisions.

## Initial Project Shape

```text
src/
├── app/                 # Expo Router routes and layouts only
├── features/            # Product capabilities by domain
├── components/          # Reusable presentation components
├── design/              # Tokens and primitives
├── data/                # API clients, schemas, and repositories
├── platform/            # Explicit iOS/Android adapters
├── analytics/           # Typed product events
└── test/                # Shared test support
```

Routes should compose feature modules; business rules should not live inside route files.

## Consequences

### Positive

- Faster start for a React-oriented owner or team.
- Shared iOS and future Android code.
- Clear path to native Swift when required.
- Easier consistency across the five approved primary destinations.

### Costs and Risks

- Native dependency changes require rebuilding the development client.
- Some Apple-specific UI or SDK work may still require Swift and Xcode.
- Cross-platform abstractions can hide platform differences if adapters and testing are neglected.
- Expo and React Native dependency upgrades require active maintenance.

## Revisit Triggers

Reassess this decision if an approved core journey requires extensive Apple-only frameworks, sustained native rendering performance that cannot be met adequately, or a platform integration that would force a large portion of the application into native code. Isolated native modules alone are not a reason to abandon the shared client.

## Official References

- Expo project creation: <https://docs.expo.dev/get-started/create-a-project/>
- Expo Router and navigation: <https://docs.expo.dev/develop/app-navigation/>
- Expo development builds: <https://docs.expo.dev/develop/development-builds/introduction/>
- Expo Modules API: <https://docs.expo.dev/modules/overview/>
- SwiftUI overview: <https://developer.apple.com/documentation/swiftui/>
