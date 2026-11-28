begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('40000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'program-a@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb),
  ('40000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'program-b@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb);

set local role authenticated;
select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok($$ insert into public.workout_plans (name, description) values ('Test Program', 'Program test') $$,
  'User A can create a program without supplying an owner id');
select is((select count(*)::integer from public.workout_plans where name = 'Test Program'), 1,
  'User A can retrieve their new program');
select lives_ok($$ select public.add_workout_day((select id from public.workout_plans where name = 'Test Program'), 'Push') $$,
  'User A can append a workout day');
select ok((select updated_at > created_at from public.workout_plans where name = 'Test Program'),
  'Workout day changes advance the parent program timestamp');
select lives_ok($$ select public.add_workout_day_exercise(
  (select id from public.workout_days where name = 'Push'),
  (select id from public.exercises where slug = 'push-up'), 3, 10, 8, 12, 0, 60, 'Controlled reps') $$,
  'User A can add an active catalog exercise with a prescription');
select ok((select updated_at > created_at from public.workout_days where name = 'Push'),
  'Exercise changes advance the parent workout day timestamp');
select is((select count(*)::integer from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.sets = 3 and item.target_reps_min = 8),
  1, 'Exercise prescription is stored on the day exercise relationship');
select is((select count(*)::integer from public.workout_plans plan
  join public.workout_days day on day.workout_plan_id = plan.id
  join public.workout_day_exercises item on item.workout_day_id = day.id
  join public.exercises exercise on exercise.id = item.exercise_id
  where plan.name = 'Test Program' and exercise.slug = 'push-up'), 1,
  'Program details can join day exercises to catalog information');
select lives_ok($$ update public.workout_plans set name = 'Updated Program' where name = 'Test Program' $$,
  'User A can update their program details');
select is((select count(*)::integer from public.workout_plans where name = 'Updated Program'), 1,
  'Updated program details are readable');
select lives_ok($$ select public.duplicate_workout_plan((select id from public.workout_plans where name = 'Updated Program')) $$,
  'User A can duplicate a program transactionally');
select is((select count(*)::integer from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id
  join public.workout_plans plan on plan.id = day.workout_plan_id
  where plan.name = 'Copy of Updated Program' and item.notes = 'Controlled reps'), 1,
  'Duplicate includes its day exercise and prescription values');
select is((select count(*)::integer from public.workout_days day
  where day.workout_plan_id = (select id from public.workout_plans where name = 'Copy of Updated Program')), 1,
  'Duplicate preserves the workout day count');
select is((select count(*)::integer from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id
  join public.workout_plans plan on plan.id = day.workout_plan_id
  join public.exercises exercise on exercise.id = item.exercise_id
  where plan.name = 'Copy of Updated Program' and exercise.slug = 'push-up'), 1,
  'Duplicate reuses the catalog exercise row');
select lives_ok($$ select public.add_workout_day((select id from public.workout_plans where name = 'Updated Program'), 'Pull') $$,
  'User A can add a second day');
select lives_ok($$ select public.reorder_workout_days(
  (select id from public.workout_plans where name = 'Updated Program'),
  array[(select id from public.workout_days where name = 'Pull'), (select id from public.workout_days where name = 'Push')], (select updated_at from public.workout_plans where name = 'Updated Program')) $$,
  'User A can reorder all days');
select throws_ok($$ select public.reorder_workout_days(
  (select id from public.workout_plans where name = 'Updated Program'),
  array[(select id from public.workout_days where name = 'Pull'), (select id from public.workout_days where name = 'Push')],
  (select updated_at - interval '1 microsecond' from public.workout_plans where name = 'Updated Program')) $$,
  '40001', null, 'Day reorder rejects a stale program version');
select is((select name from public.workout_days where workout_plan_id =
  (select id from public.workout_plans where name = 'Updated Program') and position = 0), 'Pull',
  'Reordered day positions match the supplied order');
select lives_ok($$ update public.workout_day_exercises set target_reps = 11, rest_seconds = 90
  where workout_day_id = (select id from public.workout_days where name = 'Push') $$,
  'User A can update an exercise prescription');
select is((select target_reps::integer from public.workout_day_exercises
  where workout_day_id = (select id from public.workout_days where name = 'Push')), 11,
  'Prescription updates are persisted');
select lives_ok($$ select public.add_workout_day_exercise(
  (select id from public.workout_days where name = 'Push'),
  (select id from public.exercises where slug = 'dumbbell-curl'), 2, 12) $$,
  'User A can add another exercise for ordering');
select lives_ok($$ select public.reorder_workout_day_exercises(
  (select id from public.workout_days where name = 'Push'),
  array[(select id from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'dumbbell-curl')),
         (select id from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'push-up'))], (select updated_at from public.workout_days where name = 'Push')) $$,
  'User A can reorder exercises within one day');
select is((select exercise_id from public.workout_day_exercises where workout_day_id =
  (select id from public.workout_days where name = 'Push') and position = 0),
  (select id from public.exercises where slug = 'dumbbell-curl'), 'Exercise positions match the supplied order');
select throws_ok($$ select public.add_workout_day_exercise(
  (select id from public.workout_days where name = 'Push'),
  'ffffffff-ffff-4fff-8fff-ffffffffffff', 3, 10) $$, '22023', null,
  'A nonexistent or inactive catalog exercise is rejected');
select throws_ok($$ select public.add_workout_day_exercise(
  (select id from public.workout_days where name = 'Push'),
  (select id from public.exercises where slug = 'push-up'), 3, 10, 12, 8) $$,
  '23514', null, 'Invalid repetition ranges are rejected by constraints');
select throws_ok($$ select public.reorder_workout_days(
  (select id from public.workout_plans where name = 'Updated Program'),
  array[(select id from public.workout_days where name = 'Push'), (select id from public.workout_days where name = 'Push')], (select updated_at from public.workout_plans where name = 'Updated Program')) $$,
  '22023', null, 'Day reorder rejects duplicate or incomplete IDs');
select throws_ok($$ update public.workout_plans set user_id = '40000000-0000-4000-8000-000000000002'
  where name = 'Updated Program' $$, '42501', null, 'Program owner cannot be changed by the client');
select lives_ok($$ delete from public.workout_day_exercises
  where exercise_id = (select id from public.exercises where slug = 'dumbbell-curl')
    and workout_day_id = (select id from public.workout_days where name = 'Push') $$,
  'User A can remove an exercise from a workout day');
select is((select count(*)::integer from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id
  where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'dumbbell-curl')),
  0, 'Removed exercises are no longer attached to the day');
select lives_ok($$ select public.delete_workout_day((select id from public.workout_days where name = 'Pull')) $$,
  'User A can remove a workout day with position compaction');
select is((select position from public.workout_days where name = 'Push' and workout_plan_id = (select id from public.workout_plans where name = 'Updated Program')), 0,
  'Day deletion preserves contiguous order');
select is((select count(*)::integer from public.workout_days where name = 'Pull'), 0,
  'Removed workout days are no longer attached to the program');
select is((select count(*)::integer from public.workout_plans), 2,
  'User A sees only their original and duplicated programs');

select throws_ok($$ select public.add_workout_day_exercise(
  (select id from public.workout_days where name = 'Push'),
  (select id from public.exercises where slug = 'push-up'), 3, 10) $$, '23505', null,
  'The database rejects duplicate exercise assignments');
select lives_ok($$ select public.add_workout_day_exercise(
  (select id from public.workout_days where name = 'Push'),
  (select id from public.exercises where slug = 'dumbbell-curl'), 3, null) $$,
  'The database accepts a prescription without a rep target');
select is((select target_reps from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id
  where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'dumbbell-curl')), null,
  'Optional rep targets remain null');
select lives_ok($$ select public.reorder_workout_day_exercises(
  (select id from public.workout_days where name = 'Push'),
  array[(select id from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'dumbbell-curl')),
         (select id from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'push-up'))], (select updated_at from public.workout_days where name = 'Push')) $$,
  'Exercise reorder persists the requested ordering');
select throws_ok($$ select public.reorder_workout_day_exercises(
  (select id from public.workout_days where name = 'Push'),
  array[(select id from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'dumbbell-curl')),
         (select id from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'push-up'))],
  (select updated_at - interval '1 microsecond' from public.workout_days where name = 'Push')) $$,
  '40001', null, 'Exercise reorder rejects a stale day version');
select lives_ok($$ select public.remove_workout_day_exercise((select id from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id where day.name = 'Push'
  and item.exercise_id = (select id from public.exercises where slug = 'dumbbell-curl'))) $$,
  'Exercise deletion is atomic and closes ordering gaps');
select is((select position from public.workout_day_exercises item join public.workout_days day on day.id = item.workout_day_id
  where day.name = 'Push' and item.exercise_id = (select id from public.exercises where slug = 'push-up')), 0,
  'Exercise deletion leaves contiguous positions');

select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*)::integer from public.workout_plans), 0,
  'User B cannot read User A programs');
select is((select count(*)::integer from public.workout_days), 0,
  'User B cannot read User A workout days');
select is((select count(*)::integer from public.workout_day_exercises), 0,
  'User B cannot read User A exercise prescriptions');
select throws_ok($$ select public.add_workout_day((select id from public.workout_plans limit 1), 'Forged') $$,
  'P0002', null, 'User B cannot modify User A program through an RPC');
select lives_ok($$ delete from public.workout_plans $$,
  'User B cannot delete User A programs');
select throws_ok($$ select public.duplicate_workout_plan('40000000-0000-4000-8000-000000000001') $$,
  'P0002', null, 'User B cannot duplicate User A program');

select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ delete from public.workout_plans where name = 'Updated Program' $$,
  'User A can delete their own program');
select is((select count(*)::integer from public.workout_days day
  join public.workout_plans plan on plan.id = day.workout_plan_id where plan.name = 'Updated Program'), 0,
  'Deleting a program cascades to its workout days');
select is((select count(*)::integer from public.workout_day_exercises item
  join public.workout_days day on day.id = item.workout_day_id
  join public.workout_plans plan on plan.id = day.workout_plan_id where plan.name = 'Updated Program'), 0,
  'Deleting a program cascades to its exercise prescriptions');

reset role;
delete from auth.users where id in ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002');
select * from finish();
rollback;
