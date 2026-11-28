-- Align the Phase 4 schema with the workout services and support optional
-- repetition targets without changing previously stored prescriptions.

alter table public.workout_day_exercises
  alter column target_reps drop not null;

alter table public.workout_day_exercises
  add constraint workout_day_exercises_day_exercise_unique
  unique (workout_day_id, exercise_id);

create function public.set_workout_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

revoke all on function public.set_workout_updated_at() from public, anon, authenticated;

drop trigger workout_plans_set_updated_at on public.workout_plans;
drop trigger workout_days_set_updated_at on public.workout_days;
drop trigger workout_day_exercises_set_updated_at on public.workout_day_exercises;

create trigger workout_plans_set_updated_at
  before update on public.workout_plans
  for each row execute function public.set_workout_updated_at();
create trigger workout_days_set_updated_at
  before update on public.workout_days
  for each row execute function public.set_workout_updated_at();
create trigger workout_day_exercises_set_updated_at
  before update on public.workout_day_exercises
  for each row execute function public.set_workout_updated_at();

-- Child edits must update their owning program timestamp so program lists and
-- stale-write checks reflect changes made anywhere in the program tree.
grant update (updated_at) on public.workout_plans to authenticated;
grant update (updated_at) on public.workout_days to authenticated;

create function public.touch_workout_plan_from_day()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_plan_id uuid;
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;

  if tg_op = 'DELETE' then
    v_plan_id := old.workout_plan_id;
  else
    v_plan_id := new.workout_plan_id;
  end if;

  update public.workout_plans
  set updated_at = clock_timestamp()
  where id = v_plan_id
    and user_id = (select auth.uid());

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create function public.touch_workout_day_from_exercise()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_day_id uuid;
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;

  if tg_op = 'DELETE' then
    v_day_id := old.workout_day_id;
  else
    v_day_id := new.workout_day_id;
  end if;

  update public.workout_days
  set updated_at = clock_timestamp()
  where id = v_day_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.touch_workout_plan_from_day() from public, anon, authenticated;
revoke all on function public.touch_workout_day_from_exercise() from public, anon, authenticated;

create trigger workout_days_touch_plan
  after insert or update or delete on public.workout_days
  for each row execute function public.touch_workout_plan_from_day();
create trigger workout_day_exercises_touch_day
  after insert or update or delete on public.workout_day_exercises
  for each row execute function public.touch_workout_day_from_exercise();

drop function if exists public.reorder_workout_days(uuid, uuid[]);
drop function if exists public.reorder_workout_day_exercises(uuid, uuid[]);

create or replace function public.reorder_workout_days(
  p_plan_id uuid,
  p_day_ids uuid[],
  p_expected_updated_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated_at timestamptz;
  v_count integer;
  v_max_position integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_plan_id::text, 0));

  select plan.updated_at into v_updated_at
  from public.workout_plans as plan
  where plan.id = p_plan_id
    and plan.user_id = (select auth.uid())
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout program not found.';
  end if;
  if v_updated_at is distinct from p_expected_updated_at then
    raise exception using errcode = '40001', message = 'Workout program changed; reload before reordering.';
  end if;

  select count(*), coalesce(max(day.position), -1)
  into v_count, v_max_position
  from public.workout_days as day
  where day.workout_plan_id = p_plan_id;

  if p_day_ids is null
    or cardinality(p_day_ids) <> v_count
    or cardinality(p_day_ids) <> (
      select count(distinct ids.id) from unnest(p_day_ids) as ids(id)
    )
    or exists (
      select 1
      from unnest(p_day_ids) as ids(id)
      where not exists (
        select 1
        from public.workout_days as day
        where day.id = ids.id
          and day.workout_plan_id = p_plan_id
      )
    )
  then
    raise exception using errcode = '22023', message = 'Day order must contain every program day exactly once.';
  end if;

  update public.workout_days as day
  set position = v_max_position + ids.ordinality::integer
  from unnest(p_day_ids) with ordinality as ids(id, ordinality)
  where day.id = ids.id;

  update public.workout_days as day
  set position = ids.ordinality::integer - 1
  from unnest(p_day_ids) with ordinality as ids(id, ordinality)
  where day.id = ids.id;
end;
$$;

create or replace function public.reorder_workout_day_exercises(
  p_day_id uuid,
  p_item_ids uuid[],
  p_expected_updated_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan_id uuid;
  v_updated_at timestamptz;
  v_count integer;
  v_max_position integer;
begin
  select day.workout_plan_id into v_plan_id
  from public.workout_days as day
  join public.workout_plans as plan on plan.id = day.workout_plan_id
  where day.id = p_day_id
    and plan.user_id = (select auth.uid())
  for update of day;

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout day not found.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_day_id::text, 1));

  select day.updated_at into v_updated_at
  from public.workout_days as day
  where day.id = p_day_id
    and day.workout_plan_id = v_plan_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout day not found.';
  end if;
  if v_updated_at is distinct from p_expected_updated_at then
    raise exception using errcode = '40001', message = 'Workout day changed; reload before reordering.';
  end if;

  select count(*), coalesce(max(item.position), -1)
  into v_count, v_max_position
  from public.workout_day_exercises as item
  where item.workout_day_id = p_day_id;

  if p_item_ids is null
    or cardinality(p_item_ids) <> v_count
    or cardinality(p_item_ids) <> (
      select count(distinct ids.id) from unnest(p_item_ids) as ids(id)
    )
    or exists (
      select 1
      from unnest(p_item_ids) as ids(id)
      where not exists (
        select 1
        from public.workout_day_exercises as item
        where item.id = ids.id
          and item.workout_day_id = p_day_id
      )
    )
  then
    raise exception using errcode = '22023', message = 'Exercise order must contain every day exercise exactly once.';
  end if;

  update public.workout_day_exercises as item
  set position = v_max_position + ids.ordinality::integer
  from unnest(p_item_ids) with ordinality as ids(id, ordinality)
  where item.id = ids.id;

  update public.workout_day_exercises as item
  set position = ids.ordinality::integer - 1
  from unnest(p_item_ids) with ordinality as ids(id, ordinality)
  where item.id = ids.id;
end;
$$;

create function public.delete_workout_day(p_day_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan_id uuid;
  v_max_position integer;
begin
  select day.workout_plan_id into v_plan_id
  from public.workout_days as day
  join public.workout_plans as plan on plan.id = day.workout_plan_id
  where day.id = p_day_id
    and plan.user_id = (select auth.uid());

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout day not found.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_plan_id::text, 0));

  delete from public.workout_days as day
  where day.id = p_day_id
    and day.workout_plan_id = v_plan_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout day not found.';
  end if;

  select coalesce(max(day.position), -1) into v_max_position
  from public.workout_days as day
  where day.workout_plan_id = v_plan_id;

  update public.workout_days as day
  set position = v_max_position + ordered.ordinality::integer
  from (
    select day.id, row_number() over (order by day.position, day.id) as ordinality
    from public.workout_days as day
    where day.workout_plan_id = v_plan_id
  ) as ordered
  where day.id = ordered.id;

  update public.workout_days as day
  set position = ordered.ordinality::integer - 1
  from (
    select day.id, row_number() over (order by day.position, day.id) as ordinality
    from public.workout_days as day
    where day.workout_plan_id = v_plan_id
  ) as ordered
  where day.id = ordered.id;
end;
$$;

create function public.remove_workout_day_exercise(p_item_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day_id uuid;
  v_max_position integer;
begin
  select item.workout_day_id into v_day_id
  from public.workout_day_exercises as item
  join public.workout_days as day on day.id = item.workout_day_id
  join public.workout_plans as plan on plan.id = day.workout_plan_id
  where item.id = p_item_id
    and plan.user_id = (select auth.uid());

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout exercise not found.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_day_id::text, 1));

  delete from public.workout_day_exercises as item
  where item.id = p_item_id
    and item.workout_day_id = v_day_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout exercise not found.';
  end if;

  select coalesce(max(item.position), -1) into v_max_position
  from public.workout_day_exercises as item
  where item.workout_day_id = v_day_id;

  update public.workout_day_exercises as item
  set position = v_max_position + ordered.ordinality::integer
  from (
    select item.id, row_number() over (order by item.position, item.id) as ordinality
    from public.workout_day_exercises as item
    where item.workout_day_id = v_day_id
  ) as ordered
  where item.id = ordered.id;

  update public.workout_day_exercises as item
  set position = ordered.ordinality::integer - 1
  from (
    select item.id, row_number() over (order by item.position, item.id) as ordinality
    from public.workout_day_exercises as item
    where item.workout_day_id = v_day_id
  ) as ordered
  where item.id = ordered.id;
end;
$$;

revoke all on function public.reorder_workout_days(uuid, uuid[], timestamptz) from public, anon;
revoke all on function public.reorder_workout_day_exercises(uuid, uuid[], timestamptz) from public, anon;
revoke all on function public.delete_workout_day(uuid) from public, anon;
revoke all on function public.remove_workout_day_exercise(uuid) from public, anon;

grant execute on function public.reorder_workout_days(uuid, uuid[], timestamptz) to authenticated;
grant execute on function public.reorder_workout_day_exercises(uuid, uuid[], timestamptz) to authenticated;
grant execute on function public.delete_workout_day(uuid) to authenticated;
grant execute on function public.remove_workout_day_exercise(uuid) to authenticated;