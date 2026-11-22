# Development Roadmap

This roadmap sequences the approved mobile, self-service architecture. It assumes online workout logging, Supabase email/password auth with email confirmation, private body measurements, no plan sharing, and Android/iOS as supported platforms. Dependencies listed below are implementation dependencies, not claims that corresponding packages or backend services already exist.

## Phase 1 - Foundation and navigation

**Deliver:** Establish the source structure incrementally; keep Expo Router route files in `src/app/` and feature code in `src/features/`. Set up the root provider/layout boundary, auth/app route groups, shared theme and UI primitives, Supabase client, TanStack Query provider, and Zustand store foundation. Preserve strict TypeScript and mobile-only product scope; do not add auth flows or domain behavior.

**Acceptance criteria:** Android and iOS launch into the correct route group; routes stay thin; lint and TypeScript checks pass.

## Phase 2 - Supabase foundation and authentication

**Deliver:** Configure project environment values; add the profile migration and generated database types; implement email/password sign-up, confirmation-required behavior, sign-in, sign-out, recovery, and auth hydration using the Phase 1 Supabase client. Gate authenticated routes only after initial session state is known.

**Acceptance criteria:** New users confirm email; session hydration does not flash the wrong route; failures are recoverable; no server secret is bundled; profile RLS tests prove cross-user denial.

## Phase 3 - Shared Exercise Library

**Deliver:** Add the normalized, shared, authenticated-read-only exercise catalog, seed data, private media storage policy, search/filter/pagination service and hooks, and Expo Router library/details screens. Keep catalog administration separate from normal client permissions.

**Acceptance criteria:** Authenticated users can browse, search, filter, paginate, and view details; inactive catalog entries are hidden; catalog clients cannot write; RLS and service tests cover access and filters; Android and iOS layouts are checked.

## Phase 4 - Workout plans and online workout logging

**Deliver:** Add user-owned plans, ordered plan exercises, session records, performed exercise snapshots, and set records. Plan exercise rows reference the shared exercise catalog and own their ordering and prescribed sets, reps, and rest. Implement plan CRUD and online session logging/history with TanStack Query.

**Depends on:** Phase 3 catalog, Phase 2 authentication, migrations, and owner-scoped RLS.

**Acceptance criteria:** Users can manage their plans and log a session from a plan or ad hoc; failed saves preserve drafts and offer retry; editing a plan or catalog exercise does not alter completed session snapshots; database tests cover owner CRUD and cross-user denial.

## Phase 5 - Progress and body measurements

**Deliver:** Add dated body measurements with explicit units and private owner policies. Build progress summaries from workout history and measurements; defer separately stored aggregate/progress data until a concrete need appears.

**Depends on:** Phase 4 workout history and Phase 2 RLS patterns.

**Acceptance criteria:** Users can record, view, and correct their measurements; progress views handle loading/error/empty/content states; cross-user access is denied; workout history is unaffected by measurement edits.

## Phase 6 - Release readiness

**Deliver:** Complete Android/iOS integration review, auth deep-link validation, database migration/RLS review, and automated checks for important domain, route, and database behavior. Use EAS only after build configuration and credentials are intentionally established.

**Depends on:** Phases 1-5 and any release environment/configuration supplied for the project.

**Acceptance criteria:** Lint and TypeScript checks pass; automated tests cover critical auth, workout, measurement, and RLS behavior; auth and session flows are reviewed on Android/iOS; production uses only client-safe Supabase values; no web support, offline workout queue, plan sharing, or unrequested health-data features are added.
