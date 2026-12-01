begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values (
  '70000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'progress-hardening@test.invalid',
  '',
  now(),
  '{}'::jsonb,
  '{}'::jsonb
);

insert into public.fitness_goals (user_id, title, start_date)
values ('70000000-0000-4000-8000-000000000001', 'Legacy onboarding goal', current_date);

insert into public.workout_sessions (
  id, user_id, workout_plan_name_snapshot, workout_day_name_snapshot,
  status, started_at, completed_at, cancelled_at, duration_seconds
)
values
  ('70000000-0000-4000-8000-000000000101', '70000000-0000-4000-8000-000000000001',
    'Progress test', 'First week', 'completed', '2026-01-06 09:00:00+00', '2026-01-06 10:00:00+00', null, 3600),
  ('70000000-0000-4000-8000-000000000102', '70000000-0000-4000-8000-000000000001',
    'Progress test', 'Historical bucket cap', 'completed', '2000-01-06 09:00:00+00', '2000-01-06 10:00:00+00', null, 3600);

set local role authenticated;
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"70000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok($$update public.profiles set timezone = 'America/New_York' where id = auth.uid()$$,
  'Profile updates accept a valid IANA timezone');
select throws_ok($$update public.profiles set timezone = 'Invalid/Timezone' where id = auth.uid()$$,
  '22023', null, 'Profile updates reject an invalid timezone');
select ok(
  not has_column_privilege('authenticated', 'public.fitness_goals', 'goal_type', 'INSERT'),
  'Authenticated clients cannot create Phase 6 goals directly'
);
select ok(
  not has_column_privilege('authenticated', 'public.fitness_goals', 'goal_type', 'UPDATE'),
  'Authenticated clients cannot convert legacy goals to Phase 6 goals directly'
);
select ok(
  not has_column_privilege('authenticated', 'public.fitness_goals', 'status', 'UPDATE'),
  'Authenticated clients cannot update goal status directly'
);
select ok(
  not has_column_privilege('authenticated', 'public.fitness_goals', 'completed_at', 'UPDATE'),
  'Authenticated clients cannot update goal completion timestamps directly'
);
select ok(
  not has_column_privilege('authenticated', 'public.fitness_goals', 'status', 'INSERT'),
  'Authenticated clients cannot insert pre-completed goals directly'
);
select lives_ok($$select public.create_progress_goal(
  'workout_count', 'Complete ten workouts', 10, 'workouts',
  '2026-01-01', null
)$$, 'Owner-scoped goal creation still works through the validated RPC');
select lives_ok($$select public.complete_fitness_onboarding(
  array['stay_active']::text[], 'beginner', 3::smallint, 30::smallint, 'home',
  array['bodyweight']::text[], null::numeric, null::numeric, null::numeric
)$$, 'Legacy onboarding can still create an untyped goal');
select lives_ok($$select public.create_progress_goal(
  'workout_count', 'Complete one workout', 1, 'workouts',
  '2026-01-01', null
)$$, 'The progress RPC creates a goal that can be reached from source records');
select lives_ok($$select public.update_progress_goal(
  (select id from public.fitness_goals where user_id = auth.uid() and title = 'Complete one workout'),
  'Complete one workout', 1, 'workouts', '2026-01-01', null, 'completed', null
)$$, 'A reached goal can still be completed through the validated RPC');
select is(
  (select status from public.fitness_goals where user_id = auth.uid() and title = 'Complete one workout'),
  'completed',
  'The validated RPC records completion after the target is reached'
);
select is(
  jsonb_array_length(public.get_goals_progress()),
  2,
  'Legacy onboarding goals are excluded from calculated Phase 6 progress'
);
select throws_ok($$update public.fitness_goals
  set status = 'completed', completed_at = now()
  where user_id = auth.uid() and title = 'Complete ten workouts'$$,
  '42501', null, 'Direct goal completion updates are denied');
select throws_ok($$insert into public.fitness_goals (
  user_id, title, target_value, target_unit, start_date, status
) values (
  auth.uid(), 'Forged completed goal', 1, 'workouts', current_date, 'completed'
)$$, '42501', null, 'Direct goal insertion cannot supply a completed status');
select throws_ok($$insert into public.fitness_goals (
  user_id, title, start_date, goal_type
) values (
  auth.uid(), 'Forged progress goal', current_date, 'workout_count'
)$$, '42501', null, 'Direct goal insertion cannot assign a Phase 6 goal type');
select is(
  jsonb_array_length(public.get_activity_by_period(
    'week', 'UTC', '2026-01-05 00:00:00+00', '2026-01-19 00:00:00+00'
  )),
  2,
  'Activity returns every week in a requested range, including empty weeks'
);
select is(
  (public.get_activity_by_period('week', 'UTC', '2026-01-05 00:00:00+00', '2026-01-19 00:00:00+00')->0->>'workout_count')::integer,
  1,
  'The populated activity bucket counts completed workouts'
);
select is(
  (public.get_activity_by_period('week', 'UTC', '2026-01-05 00:00:00+00', '2026-01-19 00:00:00+00')->1->>'workout_count')::integer,
  0,
  'The empty activity bucket is zero-filled'
);
select is(
  jsonb_array_length(public.get_activity_by_period('week', 'UTC')),
  52,
  'All-time weekly charts are bounded to 52 buckets'
);

reset role;
delete from auth.users where id = '70000000-0000-4000-8000-000000000001';
select * from finish();
rollback;
