begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('60000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'progress-a@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb),
  ('60000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'progress-b@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb);

update public.profiles
set timezone = 'America/Los_Angeles'
where id = '60000000-0000-4000-8000-000000000001';

insert into public.workout_sessions (
  id, user_id, workout_plan_name_snapshot, workout_day_name_snapshot,
  status, started_at, completed_at, cancelled_at, duration_seconds
)
values
  ('60000000-0000-4000-8000-000000000101', '60000000-0000-4000-8000-000000000001',
    'Progress test', 'Before local day', 'completed', '2026-01-02 07:00:00+00', '2026-01-02 07:30:00+00', null, 1800),
  ('60000000-0000-4000-8000-000000000102', '60000000-0000-4000-8000-000000000001',
    'Progress test', 'Inside local day', 'completed', '2026-01-02 08:00:00+00', '2026-01-02 08:30:00+00', null, 1800),
  ('60000000-0000-4000-8000-000000000103', '60000000-0000-4000-8000-000000000001',
    'Progress test', 'Exercise history', 'completed', now() - interval '30 minutes', now(), null, 1800),
  ('60000000-0000-4000-8000-000000000104', '60000000-0000-4000-8000-000000000001',
    'Progress test', 'Cancelled', 'cancelled', '2026-01-02 09:00:00+00', null, '2026-01-02 09:30:00+00', 1800);

insert into public.session_exercises (
  id, session_id, exercise_id, exercise_slug_snapshot, performance_type, position,
  status, exercise_name_snapshot, exercise_details_snapshot,
  source_exercise_name_snapshot, source_exercise_snapshot, prescribed_sets
)
select
  '60000000-0000-4000-8000-000000000201',
  '60000000-0000-4000-8000-000000000103',
  exercise.id,
  exercise.slug,
  exercise.performance_type,
  0,
  'completed',
  exercise.name,
  '{}'::jsonb,
  exercise.name,
  '{}'::jsonb,
  1
from public.exercises exercise
where exercise.slug = 'dumbbell-curl';

insert into public.set_logs (
  id, session_exercise_id, set_number, actual_reps, actual_weight_kg,
  is_completed, completed_at
)
values (
  '60000000-0000-4000-8000-000000000301',
  '60000000-0000-4000-8000-000000000201',
  1,
  8,
  25,
  true,
  now()
);

update public.exercises
set slug = 'dumbbell-curl-renamed'
where slug = 'dumbbell-curl';

select ok(has_function_privilege(
  'authenticated',
  'public.correct_completed_workout_set(uuid,smallint,numeric,integer,numeric,numeric,text,boolean)',
  'EXECUTE'
), 'Authenticated users can invoke the owner-checked correction RPC');
select ok(not has_function_privilege(
  'anon',
  'public.correct_completed_workout_set(uuid,smallint,numeric,integer,numeric,numeric,text,boolean)',
  'EXECUTE'
), 'Anonymous users cannot invoke completed-set correction');

set local role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok($$select public.create_progress_goal(
  'workout_count', 'One local-day workout', 1, 'workouts',
  '2026-01-02', '2026-01-02'
)$$, 'User A can create a workout-count goal');
select is((
  select (public.get_goal_progress(goal.id)->>'current_value')::integer
  from public.fitness_goals goal
  where goal.user_id = auth.uid() and goal.title = 'One local-day workout'
), 1, 'Goal counts completed workouts using the profile-local date boundary and excludes cancelled sessions');

select lives_ok($$select public.create_progress_goal(
  'weight_target', 'Lose weight', 70, 'kg',
  current_date - 1, current_date + 30, null, null, 'weight', 'lose'
)$$, 'User A can create a directional weight goal');
select is((
  select public.get_goal_progress(goal.id)->>'current_value'
  from public.fitness_goals goal
  where goal.user_id = auth.uid() and goal.title = 'Lose weight'
), null::text, 'A weight goal with no measurements has an unknown current value');
select is((
  select (public.get_goal_progress(goal.id)->>'reached')::boolean
  from public.fitness_goals goal
  where goal.user_id = auth.uid() and goal.title = 'Lose weight'
), false, 'A weight goal without measurements is not considered reached');

select is((
  public.get_personal_records('dumbbell-curl-renamed')->0->>'max_weight_kg'
)::numeric, 25::numeric, 'Personal records resolve exercise identity after a catalog slug rename');
select is(
  jsonb_array_length(public.get_exercise_history('dumbbell-curl-renamed')),
  1,
  'Exercise history resolves prior session snapshots after a catalog slug rename'
);
select lives_ok($$select public.create_progress_goal(
  'exercise_performance', 'Curl strength', 30, 'kg',
  current_date - 1, current_date + 30, null, 'dumbbell-curl-renamed'
)$$, 'A slug-only exercise goal can be created');
select is(
  (select goal.exercise_identity_id::text
   from public.fitness_goals goal
   where goal.user_id = auth.uid() and goal.title = 'Curl strength'),
  (select item.exercise_identity_id::text
   from public.session_exercises item
   where item.id = '60000000-0000-4000-8000-000000000201'),
  'Slug-only goals retain the exercise identity used by session history'
);

select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$select public.correct_completed_workout_set(
  '60000000-0000-4000-8000-000000000301',
  9::smallint, 30::numeric, null::integer, null::numeric, null::numeric, null::text, true
)$$, 'P0002', null, 'User B cannot correct User A set data');
select is(jsonb_array_length(public.get_goals_progress()), 0, 'User B receives no progress goals belonging to User A');

select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$select public.correct_completed_workout_set(
  '60000000-0000-4000-8000-000000000301',
  9::smallint, 30::numeric, null::integer, null::numeric, null::numeric, null::text, true
)$$, 'User A can correct a completed set');
select is((
  public.get_personal_records('dumbbell-curl-renamed')->0->>'max_weight_kg'
)::numeric, 30::numeric, 'Correcting a historical set immediately recalculates personal records');
select lives_ok($$select public.clear_completed_workout_set(
  '60000000-0000-4000-8000-000000000301'
)$$, 'User A can clear a completed set record');
select is(jsonb_array_length(public.get_personal_records()), 0, 'Clearing the only completed set removes its personal record');
select is(jsonb_array_length(public.get_goals_progress()), 3, 'The batch progress RPC returns only User A goals');

reset role;
delete from auth.users
where id in ('60000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000002');
select * from finish();
rollback;
