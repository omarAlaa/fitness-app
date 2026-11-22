-- Phase 3 review hardening: active catalog visibility, primary muscle integrity,
-- focused difficulty filtering, and bounded media storage.

create index if not exists exercises_active_difficulty_name_idx
  on public.exercises (difficulty, name, id)
  where is_active;

-- The catalog fetches assignments by exercise_id (the primary key prefix).
-- This role-leading index has no current query consumer and was flagged unused.
drop index if exists public.exercise_muscle_groups_role_idx;

create or replace function public.enforce_exercise_primary_muscle_group()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
declare
  v_exercise_ids uuid[];
  v_exercise_id uuid;
begin
  if tg_table_name = 'exercises' then
    v_exercise_ids := array[new.id];
  elsif tg_op = 'INSERT' then
    v_exercise_ids := array[new.exercise_id];
  elsif tg_op = 'DELETE' then
    v_exercise_ids := array[old.exercise_id];
  else
    v_exercise_ids := array[old.exercise_id, new.exercise_id];
  end if;

  for v_exercise_id in
    select distinct candidate.exercise_id
    from unnest(v_exercise_ids) as candidate(exercise_id)
  loop
    if exists (
      select 1 from public.exercises as exercise where exercise.id = v_exercise_id
    ) and not exists (
      select 1
      from public.exercise_muscle_groups as assignment
      where assignment.exercise_id = v_exercise_id
        and assignment.target_role = 'primary'
    ) then
      raise exception using
        errcode = '23514',
        message = 'Exercise must have at least one primary muscle group.';
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function public.enforce_exercise_primary_muscle_group()
  from public, anon, authenticated;

drop trigger if exists exercises_require_primary_muscle_group on public.exercises;
create constraint trigger exercises_require_primary_muscle_group
  after insert on public.exercises
  deferrable initially deferred
  for each row execute function public.enforce_exercise_primary_muscle_group();

drop trigger if exists assignments_require_primary_muscle_group on public.exercise_muscle_groups;
create constraint trigger assignments_require_primary_muscle_group
  after insert or update or delete on public.exercise_muscle_groups
  deferrable initially deferred
  for each row execute function public.enforce_exercise_primary_muscle_group();

-- Hide inactive catalog rows and their relational details through direct Data API reads.
drop policy if exists exercises_authenticated_read on public.exercises;
create policy exercises_authenticated_read on public.exercises
  for select to authenticated using (is_active);

drop policy if exists exercise_instructions_authenticated_read on public.exercise_instructions;
create policy exercise_instructions_authenticated_read on public.exercise_instructions
  for select to authenticated using (
    exists (
      select 1 from public.exercises as exercise
      where exercise.id = exercise_id and exercise.is_active
    )
  );

drop policy if exists exercise_muscle_groups_authenticated_read on public.exercise_muscle_groups;
create policy exercise_muscle_groups_authenticated_read on public.exercise_muscle_groups
  for select to authenticated using (
    exists (
      select 1 from public.exercises as exercise
      where exercise.id = exercise_id and exercise.is_active
    )
  );

drop policy if exists exercise_equipment_authenticated_read on public.exercise_equipment;
create policy exercise_equipment_authenticated_read on public.exercise_equipment
  for select to authenticated using (
    exists (
      select 1 from public.exercises as exercise
      where exercise.id = exercise_id and exercise.is_active
    )
  );

drop policy if exists exercise_media_authenticated_read on public.exercise_media;
create policy exercise_media_authenticated_read on public.exercise_media
  for select to authenticated using (
    exists (
      select 1 from public.exercises as exercise
      where exercise.id = exercise_id and exercise.is_active
    )
  );

-- Limit trusted catalog uploads to common image/video formats and 15 MiB per object.
update storage.buckets
set file_size_limit = 15728640,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'video/mp4', 'video/quicktime'
    ]
where id = 'exercise-media';

drop policy if exists exercise_media_authenticated_storage_read on storage.objects;
create policy exercise_media_authenticated_storage_read on storage.objects
  for select to authenticated using (
    bucket_id = 'exercise-media'
    and exists (
      select 1
      from public.exercise_media as media
      join public.exercises as exercise on exercise.id = media.exercise_id
      where media.storage_path = name
        and exercise.is_active
    )
  );
