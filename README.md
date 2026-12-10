# Fitness Trainer

A mobile fitness-tracking app for building workout programs, logging training sessions, and reviewing personal progress.

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Android](https://img.shields.io/badge/Platform-Android-3DDC84?logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/Platform-iOS-000000?logo=apple&logoColor=white)
![Status](https://img.shields.io/badge/Status-In%20development-orange)

## Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Features](#features)
- [Technology](#technology)
- [Architecture](#architecture)
- [Database and security](#database-and-security)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Project structure](#project-structure)
- [Available commands](#available-commands)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Overview

Fitness Trainer brings workout planning and personal training records together in one app. Users can browse exercise instructions, organize exercises into reusable programs, log completed workouts, and review activity, performance trends, goals, and body measurements.

It is designed for people who want a structured way to plan and track their own training, from beginners through advanced lifters. Workout plans, sessions, and progress records are private to each signed-in account. The application requires an internet connection for server-backed features.

## Screenshots

There are no app screenshots or recordings in the repository yet. The available images are application icons and splash assets, rather than captures of the product UI.

## Features

The following features have corresponding routes, feature modules, and data-access implementations in the current codebase:

### Accounts and onboarding

- Email and password sign-up, sign-in, and sign-out.
- Email confirmation, confirmation resend, and password recovery.
- A resumable onboarding flow for training goals, experience, schedule, location, equipment, and optional starting measurements.
- A profile for display name, metric or imperial units, and workout time zone.

### Exercise library

- Browse a shared exercise catalog and view exercise instructions, target muscle groups, equipment, and media.
- Search and filter by difficulty, muscle group, and equipment, with paginated results.
- Catalog access is read-only for signed-in app users.

### Workout programs and sessions

- Create, edit, duplicate, and delete workout programs.
- Build and reorder program days and their exercise prescriptions.
- Start sessions from a program, pause and resume them, and log completed sets.
- Use a rest timer, skip or replace session exercises, and finish or cancel a session.
- Review completed workout history and session details.

### Progress and measurements

- Review workout summaries and activity by time period.
- Explore exercise performance history and personal records.
- Create, update, and manage fitness goals, with progress derived from workout and measurement data.
- Record, review, edit, and delete dated body measurements.
- View progress trends in native charts.

## Technology

| Area | Technology | Role |
| --- | --- | --- |
| Mobile app | Expo SDK 58, React Native 0.88.1, React 19.3 | Cross-platform iOS and Android application runtime and UI |
| Language | TypeScript 6 | Strictly typed application and data boundaries |
| Navigation | Expo Router 58 | File-based routes, nested screens, and authentication-aware route groups |
| Backend | Supabase JS 2, Supabase Auth, PostgreSQL | Account management, database access, and private exercise media |
| Server state | TanStack Query 5 | Feature-scoped remote queries, mutations, caching, and invalidation |
| Forms and validation | React Hook Form, Zod | Form state and input validation for goal and measurement workflows |
| Client state and UI | Zustand, React Context, React Native StyleSheet, React Native SVG | Shared preference state, session/theme providers, native styling, and progress charts |
| Testing | Jest 30, jest-expo, React Native Testing Library, pgTAP SQL tests | Application tests and database/RLS tests |

Dependency versions are maintained in [`package.json`](package.json) and [`package-lock.json`](package-lock.json).

## Architecture

Routes live in `src/app/`; supporting UI, feature logic, validation, queries, and data access live in `src/features/`. Shared infrastructure is kept in `src/lib/`, with shared visual primitives and theme tokens in `src/shared/`.

The root layout provides the TanStack Query client, theme, and authentication context. Expo Router gates authentication, onboarding, and signed-in routes after the account state and profile have loaded. Feature query hooks call feature services, which use the shared Supabase client. TanStack Query manages remote server state; component state handles screen-specific UI and drafts.

```mermaid
flowchart LR
  Routes["Expo Router routes"] --> Features["Feature screens and query hooks"]
  Features --> Services["Feature data-access services"]
  Features <--> Query["TanStack Query cache"]
  Services --> Client["Supabase JS client"]
  AuthContext["Auth context"] --> Client
  Client --> Auth["Supabase Auth"]
  Client --> Database["PostgreSQL and PostgREST"]
  Client --> Media["Private exercise-media Storage"]
  Database --> RLS["Row Level Security"]
```

Native Supabase sessions use Expo SecureStore. The root route waits for authentication and profile/onboarding state before routing users, while authorization is enforced by PostgreSQL policies and database operations rather than by navigation guards alone.

## Database and security

Versioned SQL migrations in [`supabase/migrations/`](supabase/migrations/) define the current backend. The implemented model includes:

- **Accounts and onboarding:** `profiles`, `fitness_goals`, `training_preferences`, `onboarding_drafts`, and `body_measurements`.
- **Shared catalog:** `exercises`, categories, muscle groups, equipment, instructions, exercise relationships, and media metadata.
- **Plans:** `workout_plans`, `workout_days`, and `workout_day_exercises`.
- **Workout history:** `workout_sessions`, `session_exercises`, and `set_logs`.

Profiles are keyed to the Supabase Auth user. Private records are owner-scoped; child plan and session records are checked through their parent. The shared exercise catalog is readable to authenticated users and is not writable by normal app clients. Session writes use database functions that validate the signed-in user and the session or exercise being changed. Exercise media is stored in a private bucket and served with signed URLs.

RLS is enabled in the migrations for user and catalog tables, with owner or authenticated-read policies appropriate to each table. The repository includes database tests for owner access and cross-user denial under [`supabase/tests/`](supabase/tests/).

Only the Supabase project URL and publishable client key belong in the app environment. Both are bundled into the client and must be treated as public values; never use a service-role key, database password, or other server secret in the app.

## Getting started

### Prerequisites

- Node.js and npm.
- A Supabase project for authentication and server-backed features.
- For local device testing: an Android emulator/device, or an iOS simulator/device. The iOS simulator requires macOS and Xcode.

### 1. Clone and install

```bash
git clone https://github.com/omarAlaa/fitness-app.git
cd fitness-app
npm ci
```

### 2. Configure Supabase

1. Create a Supabase project.
2. In Supabase Auth, enable email/password sign-in and require email confirmation.
3. Configure the Auth redirect allowlist for the app's `fitnessapp` scheme and `auth/callback` route. Add the development redirect URL used by your device workflow if it differs.
4. Apply the SQL files in [`supabase/migrations/`](supabase/migrations/) to the project in filename order.
5. Copy the project URL and publishable key from the Supabase project API settings into your local environment file as described below.

This repository contains SQL migrations and pgTAP tests, but does not include `supabase/config.toml` or a Supabase CLI script. A local Supabase CLI workflow therefore needs to be configured separately; do not assume `supabase start` or `supabase db push` is ready to run from this checkout.

### 3. Set environment variables

Copy `.env.example` to `.env` and replace the example values with your Supabase project's URL and publishable key. For PowerShell:

```powershell
Copy-Item .env.example .env
```

For macOS/Linux:

```bash
cp .env.example .env
```

Restart Expo after changing environment values.

### 4. Start the app

Start the Expo development server:

```bash
npm run start
```

To open a configured Android emulator:

```bash
npm run android
```

To open the iOS simulator (macOS with Xcode):

```bash
npm run ios
```

## Environment variables

| Variable | Required | Purpose | Where to get it |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Supabase project endpoint used by the app client | Supabase project API settings |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable client key used for authenticated client requests | Supabase project API settings |

These `EXPO_PUBLIC_` values are intentionally public and are included in app builds. The project `.gitignore` excludes `.env`; keep real local values there and never commit them. The committed [`.env.example`](.env.example) contains placeholders only.

## Project structure

```text
.
├── assets/                 # App icons, splash art, and brand assets
├── docs/                   # Supporting project documentation
├── src/
│   ├── app/                # Expo Router routes and layouts
│   │   ├── (app)/          # Signed-in application routes
│   │   ├── (auth)/         # Sign-in, sign-up, and account recovery
│   │   ├── (onboarding)/   # Fitness onboarding flow
│   │   └── auth/           # Auth callback route
│   ├── features/           # auth, exercises, onboarding, profile, progress, workouts
│   ├── lib/                # Supabase client, TanStack Query, and shared stores
│   └── shared/             # Theme and reusable UI components
├── supabase/
│   ├── migrations/         # Versioned database schema and function changes
│   └── tests/              # SQL and RLS tests
├── .env.example            # Safe environment-variable template
├── app.json                # Expo configuration
└── package.json            # Dependencies and npm scripts
```

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run start` | Start the Expo development server |
| `npm run android` | Start Expo and open the Android target |
| `npm run ios` | Start Expo and open the iOS target |
| `npm run lint` | Run the Expo ESLint command |
| `npm test` | Run the Jest suite in-band |
| `npx tsc --noEmit` | Run the TypeScript compiler without emitting files |

There is no formatter, production build, or export script defined in `package.json`. The repository does include a `web` script and Expo web configuration, but web is not a supported product target.

## Roadmap

### Implemented

- [x] Email/password authentication, email confirmation, and account recovery
- [x] Fitness onboarding, profile preferences, and the shared exercise catalog
- [x] Workout program creation and editing
- [x] Online workout sessions, set logging, rest timers, and session history
- [x] Progress summaries, performance history, goals, and body measurements
- [x] Owner-scoped database access policies and database security tests

### Planned

- [ ] Complete Android and iOS release-readiness validation and configure production builds
- [ ] Review authentication deep links and end-to-end flows on supported devices before distribution

The app is not presented as published on the App Store or Google Play.

## Contributing

Contributions are welcome:

1. Fork the repository and create a focused branch from the default branch.
2. Make changes consistent with the feature-based structure and existing TypeScript conventions.
3. Run relevant checks before opening a pull request:

   ```bash
   npm run lint
   npx tsc --noEmit
   npm test
   ```

4. Open a pull request with a concise description, the motivation, and any relevant device or database test notes.

Do not include real `.env` values, server credentials, or unrelated generated native project files.

## License

The repository contains an [MIT license](LICENSE). Its current copyright notice identifies 650 Industries, Inc. (Expo); confirm or update the project attribution before treating the license notice as final.
