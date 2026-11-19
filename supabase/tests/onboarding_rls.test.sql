begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('20000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'onboard-a@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb),
  ('20000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'onboard-b@test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb);
insert into public.onboarding_drafts (user_id) values ('20000000-0000-4000-8000-000000000002');

select is((select count(*)::integer from public.profiles where id = '20000000-0000-4000-8000-000000000001'), 1, 'Auth trigger creates onboarding user A profile');
select is((select count(*)::integer from public.profiles where id = '20000000-0000-4000-8000-000000000002'), 1, 'Auth trigger creates onboarding user B profile');

set local role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok($$ insert into public.onboarding_drafts (user_id) values ('20000000-0000-4000-8000-000000000001') $$, 'User A can create their own draft');
select is((select count(*)::integer from public.onboarding_drafts), 1, 'User A sees their own draft');
select lives_ok($$ update public.onboarding_drafts set current_step = 'welcome' where user_id = auth.uid() $$, 'User A can update their own draft without changing its owner');
select is((select count(*)::integer from public.onboarding_drafts where user_id = '20000000-0000-4000-8000-000000000002'), 0, 'User A cannot read user B draft');
select throws_ok($$ insert into public.onboarding_drafts (user_id) values ('20000000-0000-4000-8000-000000000002') $$, '42501', null, 'User A cannot create a draft for user B');
select lives_ok($$ update public.onboarding_drafts set current_step = 'review' where user_id = '20000000-0000-4000-8000-000000000002' $$, 'User A cross-owner draft update is denied by RLS');
select throws_ok($$ update public.onboarding_drafts set user_id = '20000000-0000-4000-8000-000000000002' where user_id = '20000000-0000-4000-8000-000000000001' $$, '42501', null, 'Draft ownership column cannot be changed');

select isnt(public.complete_fitness_onboarding(
  array['build_muscle', 'lose_weight']::text[], 'intermediate', 4::smallint, 45::smallint,
  'gym', array['dumbbells']::text[], 180, 92.3, 75.5
), null, 'User A can complete onboarding');
select ok((select onboarding_completed_at is not null from public.profiles where id = auth.uid()), 'Completion timestamp is set after saves');
select is((select count(*)::integer from public.training_preferences where user_id = auth.uid() and training_days_per_week = 4), 1, 'Training preferences were saved');
select is((select count(*)::integer from public.fitness_goals where user_id = auth.uid() and goal_key in ('build_muscle', 'lose_weight')), 2, 'Multiple preset goals were saved');
select is((select target_value from public.fitness_goals where user_id = auth.uid() and goal_key = 'lose_weight'), 75.5::numeric, 'Target weight is saved with weight goal');
select is((select count(*)::integer from public.body_measurements where user_id = auth.uid()), 2, 'Only provided height and current weight measurements were saved');
select is((select count(*)::integer from public.onboarding_drafts where user_id = auth.uid()), 0, 'Completed onboarding draft was removed');
select is(public.complete_fitness_onboarding(
  array['build_muscle', 'lose_weight']::text[], 'intermediate', 4::smallint, 45::smallint,
  'gym', array['dumbbells']::text[], 180, 92.3, 75.5
), (select onboarding_completed_at from public.profiles where id = auth.uid()), 'Retrying completion returns the existing timestamp');
select is((select count(*)::integer from public.body_measurements where user_id = auth.uid()), 2, 'Retrying completion does not duplicate measurements');
select throws_ok($$ select public.complete_fitness_onboarding(array[]::text[], 'beginner', 3::smallint, 30::smallint, 'home', array[]::text[], null, null, null) $$, '22023', null, 'Completion rejects missing fitness goals');

select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","role":"authenticated"}', true);

select throws_ok($$ update public.profiles set onboarding_completed_at = now() where id = auth.uid() $$, '23514', 'Required onboarding records must be saved before completion.', 'Completion cannot be set before required onboarding records exist');
select is((select count(*)::integer from public.onboarding_drafts), 1, 'User B sees only their own draft');
select is((select current_step from public.onboarding_drafts where user_id = auth.uid()), 'welcome', 'User A could not change user B draft');
select is((select count(*)::integer from public.onboarding_drafts where user_id = '20000000-0000-4000-8000-000000000001'), 0, 'User B cannot read user A draft');
select isnt(public.complete_fitness_onboarding(
  array['stay_active']::text[], 'beginner', 3::smallint, 30::smallint,
  'home', array[]::text[], null, null, null
), null, 'User B can complete without optional measurements');
select throws_ok($$ update public.profiles set onboarding_completed_at = null where id = auth.uid() $$, '23514', 'Onboarding completion cannot be cleared.', 'Completion cannot be cleared after onboarding is saved');
select is((select count(*)::integer from public.body_measurements where user_id = auth.uid()), 0, 'Skipped measurements are not stored');
select is((select count(*)::integer from public.fitness_goals where user_id = auth.uid() and goal_key = 'stay_active'), 1, 'User B can read their own goal');
select is((select count(*)::integer from public.fitness_goals where user_id = '20000000-0000-4000-8000-000000000001'), 0, 'User B cannot read user A goals');
select is((select training_days_per_week::integer from public.training_preferences where user_id = auth.uid()), 3, 'User B reads their own preferences');
select lives_ok($$ insert into public.body_measurements (user_id, measurement_type, value, unit) values (auth.uid(), 'weight', 80, 'kg') $$, 'User B can insert an owned measurement');

select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ update public.training_preferences set training_days_per_week = 2 where user_id = '20000000-0000-4000-8000-000000000002' $$, 'User A cross-owner preference update is denied by RLS');
select lives_ok($$ delete from public.body_measurements where user_id = '20000000-0000-4000-8000-000000000002' $$, 'User A cross-owner measurement delete is denied by RLS');
select is((select count(*)::integer from public.body_measurements where user_id = '20000000-0000-4000-8000-000000000002'), 0, 'User A cannot read user B measurements');

select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select training_days_per_week::integer from public.training_preferences where user_id = auth.uid()), 3, 'User A could not change user B preferences');
select is((select count(*)::integer from public.body_measurements where user_id = auth.uid()), 1, 'User A could not delete user B measurements');

reset role;
delete from auth.users where id in ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002');
select is((
  select count(*)::integer
  from public.training_preferences
  where user_id in ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002')
), 0, 'Auth deletion cascades to private onboarding rows');
select * from finish();
rollback;


