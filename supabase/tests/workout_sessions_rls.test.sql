begin;
create extension if not exists pgtap with schema extensions;
select plan(75);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('50000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'session-a@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb),
  ('50000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'session-b@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.workout_plans (id, user_id, name)
values ('50000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000001', 'Test Program');
insert into public.workout_days (id, workout_plan_id, name, position)
values
  ('50000000-0000-4000-8000-000000000020', '50000000-0000-4000-8000-000000000010', 'Strength', 0),
  ('50000000-0000-4000-8000-000000000021', '50000000-0000-4000-8000-000000000010', 'Other Day', 1);
insert into public.workout_day_exercises (
  id, workout_day_id, exercise_id, position, sets, target_reps, target_weight_kg, rest_seconds
)
values
  ('50000000-0000-4000-8000-000000000030', '50000000-0000-4000-8000-000000000020',
    (select id from public.exercises where slug = 'push-up'), 0, 2, 10, 0, 60),
  ('50000000-0000-4000-8000-000000000031', '50000000-0000-4000-8000-000000000020',
    (select id from public.exercises where slug = 'dumbbell-curl'), 1, 3, 12, 8, 60),
  ('50000000-0000-4000-8000-000000000032', '50000000-0000-4000-8000-000000000021',
    (select id from public.exercises where slug = 'bodyweight-squat'), 0, 1, 10, 0, 60);

select ok(has_table_privilege('authenticated', 'public.workout_sessions', 'select'), 'Authenticated users can read their sessions');
select ok(has_table_privilege('authenticated', 'public.session_exercises', 'select'), 'Authenticated users can read session exercises');
select ok(has_table_privilege('authenticated', 'public.set_logs', 'select'), 'Authenticated users can read set logs');
select ok(not has_table_privilege('anon', 'public.workout_sessions', 'select'), 'Anonymous users cannot read sessions');
select ok(not has_table_privilege('authenticated', 'public.workout_sessions', 'insert'), 'Clients cannot insert sessions directly');
select ok(not has_table_privilege('authenticated', 'public.workout_sessions', 'update'), 'Clients cannot update sessions directly');
select ok(not has_table_privilege('authenticated', 'public.workout_sessions', 'delete'), 'Clients cannot delete sessions directly');
select ok(not has_table_privilege('authenticated', 'public.session_exercises', 'insert'), 'Clients cannot insert session exercises directly');
select ok(not has_table_privilege('authenticated', 'public.session_exercises', 'update'), 'Clients cannot update session exercises directly');
select ok(not has_table_privilege('authenticated', 'public.session_exercises', 'delete'), 'Clients cannot delete session exercises directly');
select ok(not has_table_privilege('authenticated', 'public.set_logs', 'insert'), 'Clients cannot insert set logs directly');
select ok(not has_table_privilege('authenticated', 'public.set_logs', 'update'), 'Clients cannot update set logs directly');
select ok(not has_table_privilege('authenticated', 'public.set_logs', 'delete'), 'Clients cannot delete set logs directly');

set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$insert into public.workout_day_exercises (
  workout_day_id, exercise_id, position, sets, target_reps, target_reps_min, target_reps_max
) values (
  '50000000-0000-4000-8000-000000000020',
  (select id from public.exercises where slug = 'push-up'),
  2, 1, 10, null, 12
)$$, '23514', null, 'Program prescriptions reject a rep range with one missing bound');
select throws_ok($$insert into public.workout_day_exercises (
  workout_day_id, exercise_id, position, sets, target_reps, target_reps_min, target_reps_max
) values (
  '50000000-0000-4000-8000-000000000021',
  (select id from public.exercises where slug = 'push-up'),
  1, 1, null, null, 12
)$$, '23514', null, 'Program prescriptions reject one missing rep bound when target reps are optional');
select lives_ok($$insert into public.workout_day_exercises (
  workout_day_id, exercise_id, position, sets, target_reps, target_reps_min, target_reps_max
) values (
  '50000000-0000-4000-8000-000000000021',
  (select id from public.exercises where slug = 'push-up'),
  1, 1, null, 8, 12
)$$, 'A complete rep range is valid when the target reps value is optional');
delete from public.workout_day_exercises
where workout_day_id = '50000000-0000-4000-8000-000000000021'
  and position = 1;
select lives_ok(
  $$select public.start_workout_session('50000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000020')$$,
  'User A can atomically start a workout from an owned program day'
);
select set_config('test.session_id',
  (select id::text from public.workout_sessions where user_id = auth.uid() and status = 'in_progress'), true);
select set_config('test.session_exercise_id',
  (select id::text from public.session_exercises where session_id = current_setting('test.session_id')::uuid and position = 0), true);
select is((select count(*)::integer from public.workout_sessions where status = 'in_progress'), 1,
  'User A can retrieve the active session');
select is((select count(*)::integer from public.session_exercises where session_id = current_setting('test.session_id')::uuid), 2,
  'Starting a session copies each assigned exercise');
select is((select count(*)::integer from public.set_logs
  where session_exercise_id in (select id from public.session_exercises where session_id = current_setting('test.session_id')::uuid)), 5,
  'Starting a session creates the prescribed set slots');
reset role;
select throws_ok($$insert into public.session_exercises (
  session_id, exercise_id, position, exercise_name_snapshot, exercise_details_snapshot,
  source_exercise_name_snapshot, source_exercise_snapshot, prescribed_sets,
  target_reps_min, target_reps_max
) values (
  current_setting('test.session_id')::uuid,
  (select id from public.exercises where slug = 'push-up'),
  2, 'Push-up', '{}'::jsonb, 'Push-up', '{}'::jsonb, 1, null, 8
)$$, '23514', null, 'Session snapshots reject a rep range with one missing bound');
set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.start_workout_session(
  '50000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000020'
)::text, current_setting('test.session_id'), 'Retrying the same start request returns the existing session');
select throws_ok(
  $$select public.start_workout_session('50000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000021')$$,
  '23505', null, 'A user cannot start a second active session'
);

select lives_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  1::smallint, 10::smallint, 20::numeric, 7::numeric, null, true
)$$, 'User A can log and complete a set');
select lives_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  1::smallint, 11::smallint, 22.5::numeric, 8::numeric, 'retry', true
)$$, 'Retrying a set request updates its existing slot');
select is((select count(*)::integer from public.set_logs
  where session_exercise_id = current_setting('test.session_exercise_id')::uuid and set_number = 1), 1,
  'Repeated set requests do not create duplicate set records');
select is((select actual_reps::integer from public.set_logs
  where session_exercise_id = current_setting('test.session_exercise_id')::uuid and set_number = 1), 11,
  'Set updates persist actual repetitions');
select throws_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  1::smallint, 10::smallint, 2001::numeric, null, null, false
)$$, '23514', null, 'Set logging rejects out-of-range actual weight');
select throws_ok($$select public.start_rest_timer(
  current_setting('test.session_id')::uuid, null::smallint
)$$, '22023', null, 'Rest timer RPC rejects a null duration');
select lives_ok($$select public.start_rest_timer(current_setting('test.session_id')::uuid, 90::smallint)$$,
  'User A can start a persistent rest timer');
select ok((select rest_started_at is not null and rest_duration_seconds = 90
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Rest timer start and duration are persisted');
select lives_ok($$select public.pause_rest_timer(current_setting('test.session_id')::uuid)$$,
  'User A can pause a rest timer');
select ok((select rest_started_at is null and rest_duration_seconds is null
    and rest_paused_remaining_seconds between 0 and 90
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Pausing a rest timer persists its remaining duration');
select lives_ok($$select public.resume_rest_timer(current_setting('test.session_id')::uuid)$$,
  'User A can resume a paused rest timer');
select ok((select rest_started_at is not null and rest_duration_seconds between 0 and 90
    and rest_paused_remaining_seconds is null
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Resuming a rest timer persists a new start timestamp');
select lives_ok($$select public.pause_workout_session(current_setting('test.session_id')::uuid)$$,
  'User A can pause a workout');
select ok((select paused_at is not null and rest_started_at is null
    and rest_paused_remaining_seconds between 0 and 90
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Pausing a workout preserves the rest timer remaining duration');
select throws_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  2::smallint, 8::smallint, 20::numeric, null, null, false
)$$, '22023', null, 'Set logging is rejected while a session is paused');
select lives_ok($$select public.resume_workout_session(current_setting('test.session_id')::uuid)$$,
  'User A can resume a workout');
select ok((select paused_at is null and paused_duration_seconds >= 0
    and rest_started_at is not null and rest_paused_remaining_seconds is null
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Resuming accumulates paused time and restarts the paused rest timer');
select lives_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  2::smallint, 10::smallint, 20::numeric, null, null, true
)$$, 'User A can complete another set');
select lives_ok($$select public.log_workout_set(
  (select id from public.session_exercises where session_id = current_setting('test.session_id')::uuid and position = 1),
  1::smallint, 12::smallint, 8::numeric, null, null, true
)$$, 'User A can log a set for another session exercise');
select is((select status from public.session_exercises where id = current_setting('test.session_exercise_id')::uuid),
  'completed', 'An exercise is marked complete after its prescribed sets are completed');
select lives_ok($$select public.finish_workout_session_with_notes(
  current_setting('test.session_id')::uuid, 'Workout note'
)$$, 'User A can atomically finish an active session with notes');
select lives_ok($$select public.finish_workout_session(current_setting('test.session_id')::uuid)$$,
  'The original finish operation remains idempotent after finish-with-notes');
select is((select notes from public.workout_sessions
  where id = current_setting('test.session_id')::uuid),
  'Workout note', 'Finish notes are stored with the completed session');
select is((select count(*)::integer from public.workout_sessions where status = 'in_progress'), 0,
  'Finished sessions are no longer active');
select is((select count(*)::integer from public.workout_sessions where status = 'completed'), 1,
  'Finished sessions appear in completed history');
select ok((select duration_seconds >= 0 and paused_duration_seconds >= 0
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Finish stores a nonnegative active duration excluding pauses');
select throws_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  1::smallint, 12::smallint, 22.5::numeric, 8::numeric, null, true
)$$, '22023', null, 'Completed session set records cannot be modified');

select lives_ok($$select public.start_workout_session(
  '50000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000020'
)$$, 'User A can start another session after finishing');
select set_config('test.cancelled_session_id',
  (select id::text from public.workout_sessions where user_id = auth.uid() and status = 'in_progress'), true);
select lives_ok($$select public.replace_session_exercise(
  (select id from public.session_exercises where session_id = current_setting('test.cancelled_session_id')::uuid and position = 0),
  (select id from public.exercises where slug = 'bodyweight-squat')
)$$, 'User A can replace an exercise before logging set data');
select ok((select exercise_name_snapshot = 'Bodyweight squat'
    and source_exercise_name_snapshot = 'Push-up'
  from public.session_exercises
  where session_id = current_setting('test.cancelled_session_id')::uuid and position = 0),
  'Replacement updates the active snapshot but preserves the program exercise snapshot');
select lives_ok($$select public.skip_session_exercise(
  (select id from public.session_exercises where session_id = current_setting('test.cancelled_session_id')::uuid and position = 1)
)$$, 'User A can skip an unfinished exercise');
select is((select status from public.session_exercises
  where session_id = current_setting('test.cancelled_session_id')::uuid and position = 1),
  'skipped', 'Skipped exercises retain their session status');
select lives_ok($$select public.reorder_session_exercises(
  current_setting('test.cancelled_session_id')::uuid,
  array[
    (select id from public.session_exercises where session_id = current_setting('test.cancelled_session_id')::uuid and position = 1),
    (select id from public.session_exercises where session_id = current_setting('test.cancelled_session_id')::uuid and position = 0)
  ]
)$$, 'User A can atomically reorder session exercises');
select is((select position from public.session_exercises
  where session_id = current_setting('test.cancelled_session_id')::uuid
    and exercise_name_snapshot = 'Dumbbell curl'),
  0, 'Reordering persists the requested exercise order');
select lives_ok($$select public.cancel_workout_session(current_setting('test.cancelled_session_id')::uuid)$$,
  'User A can cancel an unfinished session');
select is((select status from public.workout_sessions where id = current_setting('test.cancelled_session_id')::uuid),
  'cancelled', 'Cancelled sessions remain distinct from completed history');
select is((select count(*)::integer from public.workout_sessions where status = 'completed'), 1,
  'Cancelled sessions are excluded from completed history');

select lives_ok($$update public.workout_plans set name = 'Renamed Program'
  where id = '50000000-0000-4000-8000-000000000010'$$,
  'The source program can be edited after a workout');
select lives_ok($$update public.workout_days set name = 'Renamed Day'
  where id = '50000000-0000-4000-8000-000000000020'$$,
  'The source day can be edited after a workout');
select lives_ok($$update public.workout_day_exercises set target_reps = 12
  where id = '50000000-0000-4000-8000-000000000030'$$,
  'The source prescription can be edited after a workout');
select ok((select session.workout_plan_name_snapshot = 'Test Program'
    and session.workout_day_name_snapshot = 'Strength'
    and item.source_exercise_name_snapshot = 'Push-up'
    and item.target_reps = 10
  from public.workout_sessions as session
  join public.session_exercises as item on item.session_id = session.id
  where session.id = current_setting('test.session_id')::uuid and item.position = 0),
  'Session names and prescription snapshots are not changed by program edits');
select lives_ok($$delete from public.workout_plans where id = '50000000-0000-4000-8000-000000000010'$$,
  'The source program can be deleted without deleting workout history');
select ok((select source_workout_plan_id is null and source_workout_day_id is null
    and workout_plan_name_snapshot = 'Test Program' and workout_day_name_snapshot = 'Strength'
  from public.workout_sessions where id = current_setting('test.session_id')::uuid),
  'Deleting the source program nulls references but retains session snapshots');

select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*)::integer from public.workout_sessions), 0, 'User B cannot read User A sessions');
select is((select count(*)::integer from public.session_exercises), 0, 'User B cannot read User A session exercises');
select is((select count(*)::integer from public.set_logs), 0, 'User B cannot read User A set logs');
select throws_ok($$select public.pause_workout_session(current_setting('test.session_id')::uuid)$$,
  'P0002', null, 'User B cannot pause User A session');
select throws_ok($$select public.pause_rest_timer(current_setting('test.cancelled_session_id')::uuid)$$,
  'P0002', null, 'User B cannot pause User A rest timer');
select throws_ok($$select public.finish_workout_session_with_notes(
  current_setting('test.session_id')::uuid, 'Unauthorized note'
)$$, 'P0002', null, 'User B cannot finish User A session with notes');
select throws_ok($$select public.log_workout_set(
  current_setting('test.session_exercise_id')::uuid,
  1::smallint, 12::smallint, 22.5::numeric, 8::numeric, null, true
)$$, 'P0002', null, 'User B cannot add sets to User A session');
select throws_ok($$insert into public.workout_sessions
  (workout_plan_name_snapshot, workout_day_name_snapshot) values ('Forged', 'Forged')$$,
  '42501', null, 'Direct session inserts are not granted');

select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$update public.workout_sessions set notes = 'changed'
  where id = current_setting('test.session_id')::uuid$$,
  '42501', null, 'Completed sessions cannot be modified directly');

reset role;
delete from auth.users
where id in ('50000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');
select * from finish();
rollback;
