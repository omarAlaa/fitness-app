# Database Schema

## Status and design rules

This document describes the logical schema for the self-service, online-only app. Supabase migrations currently implement profiles, onboarding, and a shared read-only exercise catalog. Workout plans, sessions, sets, progress, and body-measurement workflows remain future work. See `supabase/migrations/` for the applied schema and `src/lib/supabase/database.types.ts` for generated client types.

Use PostgreSQL UUID primary keys (except `profiles.id`, which matches the Supabase Auth user ID), `timestamptz` for instants, foreign keys for relationships, and constraints for required values and valid ranges. Store each user's private records with an owner association. Do not add sharing, offline-sync metadata, or a separate stored progress table in v1.

## Current exercise catalog

| Entity | Purpose and key relationships |
|---|---|
| `exercises` | Shared catalog definitions. Stable IDs and slugs can be referenced by user-owned planned and performed exercise rows. `is_active` controls normal catalog visibility. |
| `exercise_categories` | Shared category lookup referenced by `exercises.category_id`. |
| `muscle_groups` | Shared muscle lookup referenced through `exercise_muscle_groups`; each assignment records primary or secondary targeting. |
| `equipment` | Shared equipment lookup referenced through `exercise_equipment`. |
| `exercise_instructions` | Ordered instruction steps for an exercise. |
| `exercise_media` | Ordered image/video metadata, alternative text, and source/license attribution. Storage-backed media uses the private `exercise-media` bucket; catalog media is read-only to authenticated clients. |

Catalog tables are globally readable to authenticated users and writable only through trusted database operations. They are not user-owned records. Catalog administration must remain separate from normal client permissions. Media must retain its creator/source attribution and license URL when available; the exercise detail gallery displays those credits.

### Equipment preference mapping

Phase 2 onboarding retains its original preference values. When matching those preferences to catalog equipment, use an explicit mapping until preferences move to a shared equipment taxonomy:

| Onboarding value | Catalog slug |
|---|---|
| `bodyweight` | `bodyweight` |
| `dumbbells` | `dumbbells` |
| `barbell` | `barbell` |
| `bench` | `bench` |
| `resistance_bands` | `resistance-bands` |
| `kettlebells` | `kettlebell` |
| `machines` | `cable-machine` |
| `cardio_equipment` | No current catalog equivalent |

## Future workout model

| Entity | Purpose and key relationships |
|---|---|
| `profiles` | App profile for one Auth user. `id` references `auth.users.id` and is the profile owner key. |
| `workout_plans` | A user's named, editable plan. Has an owner and timestamps. One plan has many planned exercises. |
| `plan_exercises` | An ordered exercise prescription within one plan. References the shared exercise catalog and holds plan-specific order, target sets/reps, rest period, and optional instructions. |
| `workout_sessions` | A completed or in-progress workout log owned by a user. May reference the plan used, or be an ad hoc session. Stores session timing and optional notes. |
| `session_exercises` | Ordered performed exercises within a session. May reference the catalog exercise, and stores exercise-name and prescription snapshots so later catalog or plan edits do not rewrite history. |
| `workout_sets` | Actual performed set rows belonging to one session exercise. Store set order and the performance values required by the workout flow. |
| `body_measurements` | A user's dated measurements. Store measurement kind, numeric value, unit, timestamp, and optional note. These are private user records protected by RLS. |

Relationship summary: one Auth user has one profile and many plans, sessions, and measurements. A plan has many `plan_exercises`; each planned exercise references a shared catalog exercise. A session has many `session_exercises`; each session exercise has many `workout_sets`. A session can optionally reference its source plan. Progress screens should derive summaries from sessions, sets, and measurements rather than duplicating them in a separate table.

## Ownership, integrity, and history

- Enable RLS for every exposed table. Owner policies must cover `SELECT`, `INSERT`, `UPDATE`, and `DELETE`; child-row policies must verify ownership through their parent or a consistent owner key.
- Prevent references that cross user ownership. Enforce the rule in database constraints/policies rather than trusting UI filters.
- Keep completed session/set history distinct from editable plan prescriptions. Preserve snapshots for information whose meaning could change when a plan or exercise definition is edited.
- Keep catalog exercise rows referenced by plans/history; deactivate catalog entries rather than deleting referenced definitions. Plan ordering and prescription values belong to `plan_exercises`, not to the shared exercise row.
- Define `NOT NULL`, check constraints, foreign-key delete behavior, and indexes in migrations based on concrete product needs. Index owner/time queries and frequently used foreign keys; avoid speculative indexes.
- Store units with measurements and loads so values are interpretable. Decide supported measurement types, unit conversion/display behavior, and input ranges with the feature UX before locking constraints.
- Keep Storage private and apply least-privilege policies. Restrict accepted MIME types and object size for trusted catalog uploads.

## Migration and type workflow

1. Create a versioned SQL migration; do not make dashboard-only schema edits.
2. Review constraints, ownership paths, grants, and RLS alongside each schema change.
3. Add/update database tests that prove owner access and cross-user denial.
4. Regenerate the TypeScript database type file when table or column shapes change.
5. Apply and validate migrations in a local Supabase environment before production deployment.

See [Application Architecture](architecture.md) and [Development Roadmap](development-roadmap.md) for client boundaries and sequencing.
