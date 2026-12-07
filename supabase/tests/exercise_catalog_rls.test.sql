begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

select ok(has_table_privilege('authenticated', 'public.exercises', 'select'), 'Authenticated users can read exercises');
select ok(has_table_privilege('authenticated', 'public.exercise_instructions', 'select'), 'Authenticated users can read instructions');
select ok(has_table_privilege('authenticated', 'public.exercise_muscle_groups', 'select'), 'Authenticated users can read muscle assignments');
select ok(has_table_privilege('authenticated', 'public.exercise_equipment', 'select'), 'Authenticated users can read equipment assignments');
select ok(has_table_privilege('authenticated', 'public.exercise_media', 'select'), 'Authenticated users can read media metadata');
select ok(not has_table_privilege('anon', 'public.exercises', 'select'), 'Anonymous clients cannot read the catalog');
select ok(not has_table_privilege('authenticated', 'public.exercises', 'insert'), 'Authenticated clients cannot insert catalog rows');
select ok(not has_table_privilege('authenticated', 'public.exercises', 'update'), 'Authenticated clients cannot update catalog rows');
select ok(not has_table_privilege('authenticated', 'public.exercises', 'delete'), 'Authenticated clients cannot delete catalog rows');
select is((
  select count(*)::integer from public.exercises as exercise
  where not exists (
    select 1 from public.exercise_muscle_groups as assignment
    where assignment.exercise_id = exercise.id and assignment.target_role = 'primary'
  )
), 0, 'Every catalog exercise has a primary muscle group');

set constraints exercises_require_primary_muscle_group,
  assignments_require_primary_muscle_group immediate;
select throws_ok(
  $$insert into public.exercises (
      slug, name, description, category_id, difficulty, performance_type
    )
    select 'test-no-primary-' || replace(gen_random_uuid()::text, '-', ''),
      'Test exercise without primary muscle', 'Trigger test', id, 'beginner', 'weight_reps'
    from public.exercise_categories where slug = 'strength'$$,
  '23514',
  'Exercise must have at least one primary muscle group.',
  'Database rejects an exercise with no primary muscle assignment'
);
set constraints exercises_require_primary_muscle_group,
  assignments_require_primary_muscle_group deferred;

insert into public.exercises (
  id, slug, name, description, category_id, difficulty, is_active, performance_type
)
select '00000000-0000-4000-8000-000000000099', 'test-inactive-policy',
  'Inactive policy fixture', 'Used only by this rollback test.', id, 'beginner', false, 'weight_reps'
from public.exercise_categories where slug = 'strength';
insert into public.exercise_muscle_groups (exercise_id, muscle_group_id, target_role)
select '00000000-0000-4000-8000-000000000099', id, 'primary'
from public.muscle_groups where slug = 'chest';
set constraints exercises_require_primary_muscle_group,
  assignments_require_primary_muscle_group immediate;
set constraints exercises_require_primary_muscle_group,
  assignments_require_primary_muscle_group deferred;

set local role authenticated;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::integer from public.exercises), 24, 'Authenticated users can browse active seeded exercises');
select is((select count(*)::integer from public.exercises where slug = 'test-inactive-policy'), 0, 'Inactive exercises are hidden by RLS');
select is((select count(*)::integer from public.exercise_muscle_groups where exercise_id = '00000000-0000-4000-8000-000000000099'), 0, 'Assignments for inactive exercises are hidden by RLS');
select is((select count(*)::integer from public.exercises where slug = 'push-up'), 1, 'Exercise details can be selected by stable slug');
select is((
  select count(*)::integer
  from public.exercise_media as media
  join public.exercises as exercise on exercise.id = media.exercise_id
  where exercise.slug = 'push-up'
    and media.external_url = 'https://wger.de/media/exercise-images/1551/a6a9e561-3965-45c6-9f2b-ee671e1a3a45.png'
), 1, 'Authenticated users can browse the seeded push-up media');
select ok(exists (
  select 1
  from public.exercise_media as media
  join public.exercises as exercise on exercise.id = media.exercise_id
  where exercise.slug = 'push-up'
    and media.attribution_text is not null
    and media.source_url is not null
    and media.license_url is not null
), 'Exercise media includes attribution, source, and license details');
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
