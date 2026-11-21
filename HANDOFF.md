# Fitness Trainer App — Development Handoff

Generated from repository inspection on 2026-11-21. Statements below are based on tracked files, source code, migrations, tests, and Git metadata unless explicitly marked unverified.

## 1. Project Overview

Fitness Trainer is a self-service fitness-tracking mobile app for users managing their own profile, fitness goals, onboarding preferences, workout plans, workout sessions, progress, and body measurements. It is intended for Android and iOS and requires connectivity for workout logging. Plan sharing, offline workout logging, and web-specific product features are out of scope.

The implemented product is in the foundation/authentication/onboarding phase with the exercise catalog slice of Phase 3 also implemented. The latest commit adds the exercise library and details experience, but the actual plan and workout-session domain has not yet been built.

## 2. Technology Stack

- Expo SDK 58 (`expo` ~58.0.26), React Native 0.88.1, React 19.3.0, TypeScript 6.0.3.
- Expo Router ~58.0.32 with typed routes enabled in `app.json`.
- Supabase JS 2.119.0 for Auth and hosted PostgreSQL.
- TanStack Query 5.107.1 for server state and caching.
- Zustand 5.1.0 for shared transient theme state.
- Zod 4.6.7 for onboarding/auth validation.
- Expo SecureStore for native Supabase session persistence; `react-native-url-polyfill` and a crypto SHA-256 polyfill support Supabase auth.
- Jest 30 / jest-expo and React Native Testing Library for automated tests.
- Expo UI, Expo Image, linking, splash screen, status bar, web browser, and related Expo modules are installed.

The app has starter web configuration in `app.json`, but Android and iOS are the supported product platforms. Native `ios/` and `android/` folders do not exist and must not be created or edited by hand.

## 3. Architecture and Code Organization

### Directories

- `src/app/`: Expo Router route modules only. Route files compose feature screens and navigation.
- `src/features/auth/`: auth provider, auth state/validation, Supabase auth service, auth actions, and auth screens/components.
- `src/features/onboarding/`: onboarding provider, draft/completion queries, validation, routing, service, types, screens, and shared onboarding components.
- `src/features/profile/`: profile and fitness-goal queries/services/types/validation and profile screen.
- `src/features/exercises/`: exercise catalog types, Supabase data access, TanStack Query hooks, library/details screens, components, and tests.
- `src/shared/ui/`: `AppScreen`, `AppText`, `AppButton`.
- `src/shared/theme/`: theme provider and tokens.
- `src/lib/query/`: singleton TanStack Query client.
- `src/lib/store/`: Zustand theme store.
- `src/lib/supabase/`: Supabase client, SecureStore adapter, crypto polyfill, and generated database types.
- `supabase/migrations/`: four ordered SQL migrations.
- `supabase/tests/`: SQL RLS tests for profile, onboarding, and exercise catalog.
- `docs/`: architecture, logical schema, and roadmap documents.

### Navigation

`src/app/_layout.tsx` installs QueryClient, theme, and auth providers and renders a root Stack. `src/app/index.tsx` redirects according to auth, profile onboarding completion, and saved onboarding draft state. Protected route groups are:

- `(auth)`: sign-in, sign-up, forgot-password.
- `(onboarding)`: welcome, goals, experience, preferences, measurements, review.
- `(app)`: Today, Profile, Exercise Library, and Exercise Details.
- `auth/callback.tsx` and `reset-password.tsx`: deep-link/recovery flows.

The authenticated shell is currently a Stack, not a completed tab navigator. Today links to Profile and the exercise library. Workouts and Progress navigation have not been added.

### State and data access

Auth/session state is held in `AuthProvider`; onboarding flow state/draft UI is held in `OnboardingProvider`; screen-local state remains in screens. Remote data uses TanStack Query with feature-scoped keys and service functions behind the hooks. The Supabase client is created once in `src/lib/supabase/client.ts`. Native auth sessions use Expo SecureStore, auto refresh, persistence, PKCE, and disabled URL session detection.

RLS is the database authorization boundary. Router guards only control navigation. Feature services convert Supabase errors into feature-specific errors and preserve recoverable UI states. Styling uses `StyleSheet.create`, shared theme tokens, and named exports for reusable code; route modules use required default exports.

## 4. Product Requirements and Technical Decisions

- Email/password authentication only; email confirmation is required before authenticated app access.
- Password recovery uses deep links and PKCE callback handling.
- Each profile and domain record belongs to the Supabase Auth user ID; no sharing model exists.
- The app is online-only for workout writes. No offline mutation queue or optimistic persistence should be introduced without an explicit product decision.
- Completed workout history must remain distinct from editable plans; future sessions should preserve exercise/prescription snapshots.
- Progress should initially be derived from sessions, sets, and measurements rather than a duplicated aggregate table.
- Public Expo environment variables may contain only the Supabase URL and publishable/anon key. Secrets, service-role keys, and database credentials must never enter the bundle.
- RLS must be enabled and owner-scoped for every user-data table, with SQL tests proving cross-user denial.
- Storage buckets should only be added when required. The current exercise catalog does use a private `exercise-media` bucket for catalog media, readable by authenticated users through storage policy.
- AI features are not implemented and are not part of the current roadmap; postpone them unless product scope is explicitly changed.

## 5. Development Roadmap and Phase Progress

### Phase 1 — Foundation and navigation

Completed in the repository: feature-oriented folders, root providers, route groups, shared theme/UI, Supabase client, QueryClient, Zustand theme store, strict TypeScript aliases, and mobile-oriented routing foundation. The app still retains starter web config because that is present in `app.json`, but web is not a supported product target.

### Phase 2 — Supabase foundation, authentication, profile, and onboarding

Implemented: email/password sign-up/sign-in/sign-out, confirmation-required behavior, password recovery, callback verification/exchange, auth hydration, protected routing, profile and fitness-goal CRUD, onboarding draft persistence, six-step onboarding UI, measurements capture, completion RPC, validation, and owner-scoped migrations/tests.

Important files include `src/features/auth/*`, `src/features/onboarding/*`, `src/features/profile/*`, `src/app/(auth)/*`, `src/app/(onboarding)/*`, `src/lib/supabase/client.ts`, and the first three migrations.

### Phase 3 — Exercise catalog slice

Implemented: catalog schema and seed-oriented migration, authenticated read-only taxonomy/exercise queries, search/filter/pagination, exercise library, exercise details, signed media URLs, loading/error/empty states, and component/screen/service tests. The latest commit is `fbc382a` (`feat: Refactor exercise library and details screens with improved state management and UI components`).

Not implemented: user-owned exercise CRUD, workout plans, ordered plan exercises, workout sessions, performed exercise snapshots, workout sets, workout history, and workout logging UI. The logical schema document describes these as future entities, but no corresponding tables or feature folders exist.

### Phase 4 — Progress and body measurements

Only onboarding body-measurement capture/schema exists. A dedicated progress feature, measurement history/editing flow, summaries, and derived progress views are not implemented.

### Phase 5 — Release readiness

Not started. EAS credentials/build configuration, Android/iOS device validation, production migration review, deep-link validation on devices, and release testing remain unverified.

## 6. Supabase and Database State

### Tables currently represented by migrations/types

`profiles`, `fitness_goals`, `training_preferences`, `body_measurements`, `onboarding_drafts`, `exercise_categories`, `muscle_groups`, `equipment`, `exercises`, `exercise_instructions`, `exercise_muscle_groups`, `exercise_equipment`, and `exercise_media`.

The generated type file is `src/lib/supabase/database.types.ts`; it includes the tables above and the `complete_fitness_onboarding` function. No plan/session/set tables exist in the repository.

### Migrations

1. `20261113161411_profile_and_fitness_goals.sql`: profiles, goals, ownership constraints, grants, RLS, timestamp trigger, and automatic profile creation trigger.
2. `20261119115229_fitness_onboarding.sql`: onboarding/profile fields, preferences, measurements, drafts, grants/RLS, timestamp triggers, and completion RPC.
3. `20261119123017_onboarding_completion_guard.sql`: guards direct invalid onboarding completion changes.
4. `20261119224824_exercise_catalog_phase_3_2.sql`: catalog taxonomy, exercise metadata/instructions/relationships/media, indexes, authenticated read RLS, seed data, and the `exercise-media` storage bucket/policy.

RLS is enabled for all public tables created by these migrations. User-owned tables have owner policies for allowed operations. The catalog is read-only to authenticated users. Catalog indexes include active-name, category/difficulty, trigram name search, relationship lookup, and media ordering indexes. The exercise media storage bucket is private at the bucket level and has authenticated read policy.

Migration execution against a local or remote Supabase project, current project ref, branch, and applied migration history were not verifiable from this repository. Do not run migrations during handoff continuation without explicit authorization and a known target environment.

## 7. Environment Variables and Integrations

Required variable names observed in source and runtime output:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

`.env` exists locally and is ignored; its values are intentionally not recorded. `.gitignore` correctly ignores `.env` and `.env*.local`. `app.json` configures the `fitnessapp` scheme, Expo Router, splash screen, status bar, web starter output, SecureStore, typed routes, and React Compiler.

Repository instructions require Context7 documentation lookup for library/API questions and identify Supabase-related skills under `.agents/skills/`. The installed package list and repository configuration do not prove which MCP servers, external plugins, Supabase project connections, or another Codex account's credentials are available. The next account must reconnect/verify Context7, Supabase access, and any needed Expo/EAS integrations before using them. No external integrations beyond Expo and Supabase are evidenced in source.

## 8. Current Issues and Technical Debt

- The README is still the default create-expo-app README and does not describe the actual product.
- The logical schema document still presents future workout entities as a design contract; it is not an implemented schema.
- The authenticated shell and Today screen are functional foundations, but Workout and Progress navigation is absent.
- Exercise media opens signed URLs through `Linking`; device behavior and media UX need validation on Android and iOS.
- Supabase migration application state and production configuration are unknown.
- Deep-link confirmation/recovery behavior has unit coverage but needs real-device validation.
- No workout plan/session RLS tests exist because those tables do not exist yet.
- No dedicated progress feature or measurement history exists.
- Performance of catalog queries and signed-media URL refresh should be checked with realistic catalog data.
- No known source TODO/FIXME markers were found in the inspected application/docs files. Runtime console output from a device was not available.

## 9. Git and Repository State

- Branch: `master`, tracking `origin/master`.
- HEAD: `fbc382a`, also matching `origin/master` at inspection time.
- Latest commit: exercise library/details refactor and tests, dated 2026-11-21.
- Before creating this document, the working tree was clean (`git status --short --branch` showed only the branch line). `HANDOFF.md` is the new handoff artifact and is intentionally uncommitted.
- No changes were reset, stashed, discarded, committed, or pushed.

## 10. Exact Development Stopping Point

Development stopped immediately after commit `fbc382a`, which refactored and completed the read-only exercise library/details UI on top of the exercise catalog backend. The last completed task was adding paginated exercise browsing, search, muscle/equipment/difficulty filters, details, media, state components, routes, and tests.

The exact next product task is to begin Phase 3 workout-plan and online-workout-logging implementation. Before writing code, refine the future workout schema into a reviewed migration and establish its ownership/RLS rules. No workout-plan or session source files, migrations, or routes are present at the stopping point.

## 11. Next Steps and Continuation Instructions

1. Re-read `AGENTS.md`, `docs/architecture.md`, `docs/database-schema.md`, and `docs/development-roadmap.md`; inspect `package.json`, `src/lib/supabase/database.types.ts`, the exercise migration, and existing SQL RLS tests.
2. Verify the target Supabase project/branch and migration history without applying anything. Confirm whether the generated database types match the intended target before changing schema.
3. Design the first workout migration for `workout_plans`, `plan_exercises`, `workout_sessions`, `session_exercises`, and `workout_sets`, including UUID/FK relationships, owner paths, history snapshots, constraints, indexes, grants, and complete RLS policies. Resolve whether exercise definitions remain the current shared catalog or whether user-owned exercise records are needed; the current catalog migration is authenticated read-only, so do not assume it supports plan ownership.
4. Add SQL RLS tests for owner CRUD and cross-user denial before implementing client writes. Regenerate `database.types.ts` only through the approved project workflow after the migration is reviewed/applied in the intended development environment.
5. Implement feature-oriented `plans` and `workouts` modules, keeping routes thin and using TanStack Query. Add plan CRUD, plan exercise ordering, online session logging, failed-save retry with draft preservation, and history snapshots. Do not add offline queues.
6. Add routes/navigation for Workouts and plan/session detail flows, then add loading, error, empty, and content states plus domain/UI tests.
7. Run `npm run lint`, `npx tsc --noEmit`, `npm test -- --runInBand`, and the relevant Supabase SQL tests. Validate auth/deep links and the new flows on Android and iOS before release work.

Approval is required before applying migrations or changing a connected Supabase project. The expected outcome of the next implementation phase is a reviewed, owner-secured plan/session schema and a working online plan/logging flow that does not rewrite completed history when plans change.

## 12. Instructions for the Next Codex Agent

Start by inspecting the files listed in Step 1 above and verifying Supabase migration state. Do not infer that planned tables exist. Do not expose `.env` values, use service-role credentials in the client, modify generated native folders, or implement web-only behavior. Do not add AI, plan sharing, offline workout queues, or unrelated health integrations.

The first concrete action should be: **produce a migration/design review for the Phase 3 workout-plan and online-session schema, including its RLS test plan, before editing application code or applying any database change.**

## Verification Notes

At handoff creation, `npm run lint` passed, `npx tsc --noEmit` passed, and Jest passed with 18 suites and 60 tests. These checks load the local `.env` through Expo tooling; no values are reproduced here. Supabase remote state, device runtime behavior, current external connections, and production deployment state remain unverified.

No application source code, migration, Supabase project, configuration, or database state was modified to create this document.
