# app-architecture Specification

## Purpose

Captures the cross-cutting, code-level rules of the project: hexagonal layering with enforced dependency directions, the logging convention, the error taxonomy, the Angular house style, theming, and the test setup — as enforced by tests and tooling today.

## Requirements

### Requirement: Hexagonal layering

The system SHALL keep `src/domain/` pure (no imports of `src/infrastructure/`, `src/ui/`, `expo-*`, `isomorphic-git`, `react-native` or `@ng-native/*`), keep `src/ui/` free of any dependency on `src/infrastructure/`, and confine adapter wiring to the composition root `src/main.ts`.

#### Scenario: Architecture test fails on violation

- **WHEN** a file in `src/domain/` imports `react-native`
- **THEN** `src/architecture.test.ts` fails

### Requirement: Composition root

The system SHALL wire ports to adapters and provide the router only in `src/main.ts`, which sits outside both `domain/` and `ui/` on purpose.

#### Scenario: UI never injects an adapter

- **WHEN** a component under `src/ui/` needs a capability
- **THEN** it injects the domain use case or port token, never an infrastructure class

### Requirement: Logging convention

The system SHALL log only through the domain logger with the `[inku-kami:<scope>]` prefix (scopes include `git.clone`, `git.pullRebase`, `git.initUsername`, `git.fs`, `git.http`), and SHALL never log secrets — the token appears only as `hasToken: true/false`.

#### Scenario: Token never logged

- **WHEN** any git operation runs with a token
- **THEN** logs contain at most `hasToken: true`, never the token value

### Requirement: Error taxonomy at port boundaries

The system SHALL map raw transport errors onto domain error kinds at the port boundary (clone → `auth | not-found | network | invalid-url | internal`; pull --rebase → `conflict | auth | network`; push → `auth | network`; init-username → `push-failed | auth | conflict | io`), and the UI SHALL map kinds to French user-facing messages, every failure naming its stage.

#### Scenario: Pull conflict surfaced

- **WHEN** `pull --rebase` hits a real conflict
- **THEN** the outcome is `conflict` and the UI alerts the user

### Requirement: Zoneless signal-based house style

The system SHALL use standalone components, signals/`computed()`/`form()` for all state, `inject()` field initializers, route resolvers + `input()` for initial async loads, no lifecycle hooks, no manual `.subscribe()`, and accessibility via props (`accessibilityRole`, `accessibilityLabel`).

#### Scenario: Async load via resolver

- **WHEN** `/home` needs the username
- **THEN** it is delivered by the `usernameResolver` as a component input, not fetched in a lifecycle hook

### Requirement: Native elements and styling rules

The system SHALL use only the lowercase native elements (`view`, `text`, `pressable`, `scroll-view`, `text-input`, `image`, `switch`, `safe-area-view`, `virtual-list`, `modal`) imported per component, with `[style]` taking a React Native style object and component `styles` as real CSS; design tokens SHALL come from `src/theme.css` `:root` custom properties (with a dark `@media` palette), not hardcoded values in components.

#### Scenario: Long lists use virtual-list

- **WHEN** a list can grow long
- **THEN** it is rendered with `<virtual-list>`, reserving `<scroll-view>` for short content

### Requirement: Test setup

The system SHALL run component and domain tests in Node with a fake native layer via Vitest (`npm test`), on-device smoke tests with `npx vitest --project android` for `*.device.ts` files, typecheck with `npm run typecheck` (0 errors), and lint/format with Biome (`npm run lint`) covering the whole repo.

#### Scenario: CI order

- **WHEN** CI runs
- **THEN** Biome lint + format check runs before the tests
