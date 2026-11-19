begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select ok(has_table_privilege('authenticated', 'public.exercises', 'select'), 'Authenticated users can read exercises');
select ok(has_table_privilege('authenticated', 'public.exercise_instructions', 'select'), 'Authenticated users can read instructions');
select ok(has_table_privilege('authenticated', 'public.exercise_muscle_groups', 'select'), 'Authenticated users can read muscle assignments');
select ok(has_table_privilege('authenticated', 'public.exercise_equipment', 'select'), 'Authenticated users can read equipment assignments');
select ok(not has_table_privilege('anon', 'public.exercises', 'select'), 'Anonymous clients cannot read the catalog');
select ok(not has_table_privilege('authenticated', 'public.exercises', 'insert'), 'Authenticated clients cannot insert catalog rows');
select ok(not has_table_privilege('authenticated', 'public.exercises', 'update'), 'Authenticated clients cannot update catalog rows');
select ok(not has_table_privilege('authenticated', 'public.exercises', 'delete'), 'Authenticated clients cannot delete catalog rows');

set local role authenticated;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::integer from public.exercises), 24, 'Authenticated users can browse all seeded exercises');
select is((select count(*)::integer from public.exercises where slug = 'push-up'), 1, 'Exercise details can be selected by stable slug');
select is((select count(*)::integer from public.exercises where name ilike '%bench press%'), 2, 'Name search returns the expected exercise rows');
select is((
  select count(distinct exercise.id)::integer
  from public.exercises exercise
  join public.exercise_muscle_groups target on target.exercise_id = exercise.id
  join public.muscle_groups muscle on muscle.id = target.muscle_group_id
  join public.exercise_equipment required on required.exercise_id = exercise.id
  join public.equipment item on item.id = required.equipment_id
  where muscle.slug = 'chest' and item.slug = 'dumbbells' and exercise.difficulty = 'beginner'
), 1, 'Muscle, equipment, and difficulty filters combine without duplicate exercises');
reset role;

select * from finish();
rollback;
