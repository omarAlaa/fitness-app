-- Phase 4.3: owner-scoped workout programs and their editable prescription tree.

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_plans_name_check
    check (char_length(btrim(name)) between 1 and 120),
  constraint workout_plans_description_check
    check (description is null or char_length(btrim(description)) between 1 and 2000)
);

create table public.workout_days (
  id uuid primary key default gen_random_uuid(),
  workout_plan_id uuid not null
    references public.workout_plans (id) on delete cascade,
  name text not null,
  position integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_days_name_check
    check (char_length(btrim(name)) between 1 and 100),
  constraint workout_days_position_check check (position >= 0),
  constraint workout_days_plan_position_unique unique (workout_plan_id, position)
);

create table public.workout_day_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_day_id uuid not null
    references public.workout_days (id) on delete cascade,
  exercise_id uuid not null
    references public.exercises (id) on delete restrict,
  position integer not null,
  sets smallint not null,
  target_reps smallint not null,
  target_reps_min smallint,
  target_reps_max smallint,
  target_weight_kg numeric(7, 2),
  rest_seconds smallint,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_day_exercises_position_check check (position >= 0),
  constraint workout_day_exercises_sets_check check (sets between 1 and 100),
  constraint workout_day_exercises_target_reps_check check (target_reps between 1 and 1000),
  constraint workout_day_exercises_rep_range_check check (
    (target_reps_min is null and target_reps_max is null)
    or (
      target_reps_min between 1 and 1000
      and target_reps_max between 1 and 1000
      and target_reps_min <= target_reps_max
      and target_reps between target_reps_min and target_reps_max
    )
  ),
  constraint workout_day_exercises_weight_check
    check (target_weight_kg is null or target_weight_kg between 0 and 2000),
  constraint workout_day_exercises_rest_check
    check (rest_seconds is null or rest_seconds between 0 and 3600),
  constraint workout_day_exercises_notes_check
    check (notes is null or char_length(btrim(notes)) between 1 and 2000),
  constraint workout_day_exercises_day_position_unique unique (workout_day_id, position)
);

create index workout_plans_user_created_at_idx
  on public.workout_plans (user_id, created_at desc);
create index workout_day_exercises_exercise_id_idx
  on public.workout_day_exercises (exercise_id);

create trigger workout_plans_set_updated_at
  before update on public.workout_plans
  for each row execute function public.set_updated_at();
create trigger workout_days_set_updated_at
  before update on public.workout_days
  for each row execute function public.set_updated_at();
create trigger workout_day_exercises_set_updated_at
  before update on public.workout_day_exercises
  for each row execute function public.set_updated_at();

alter table public.workout_plans enable row level security;
alter table public.workout_days enable row level security;
alter table public.workout_day_exercises enable row level security;

revoke all on table public.workout_plans, public.workout_days,
  public.workout_day_exercises from anon, authenticated;

grant select on public.workout_plans to authenticated;
grant insert (user_id, name, description) on public.workout_plans to authenticated;
grant update (name, description) on public.workout_plans to authenticated;
grant delete on public.workout_plans to authenticated;

grant select on public.workout_days to authenticated;
grant insert (workout_plan_id, name, position) on public.workout_days to authenticated;
grant update (name, position) on public.workout_days to authenticated;
grant delete on public.workout_days to authenticated;

grant select on public.workout_day_exercises to authenticated;
grant insert (workout_day_id, exercise_id, position, sets, target_reps,
  target_reps_min, target_reps_max, target_weight_kg, rest_seconds, notes)
  on public.workout_day_exercises to authenticated;
grant update (position, sets, target_reps, target_reps_min, target_reps_max,
  target_weight_kg, rest_seconds, notes)
  on public.workout_day_exercises to authenticated;
grant delete on public.workout_day_exercises to authenticated;

create policy workout_plans_select_own on public.workout_plans
  for select to authenticated using ((select auth.uid()) = user_id);
create policy workout_plans_insert_own on public.workout_plans
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy workout_plans_update_own on public.workout_plans
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy workout_plans_delete_own on public.workout_plans
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy workout_days_select_own on public.workout_days
  for select to authenticated using (
    exists (
      select 1 from public.workout_plans as plan
      where plan.id = workout_plan_id and plan.user_id = (select auth.uid())
    )
  );
create policy workout_days_insert_own on public.workout_days
  for insert to authenticated with check (
    exists (
      select 1 from public.workout_plans as plan
      where plan.id = workout_plan_id and plan.user_id = (select auth.uid())
    )
  );
create policy workout_days_update_own on public.workout_days
  for update to authenticated using (
    exists (
      select 1 from public.workout_plans as plan
      where plan.id = workout_plan_id and plan.user_id = (select auth.uid())
    )
  ) with check (
    exists (
      select 1 from public.workout_plans as plan
      where plan.id = workout_plan_id and plan.user_id = (select auth.uid())
    )
  );
create policy workout_days_delete_own on public.workout_days
  for delete to authenticated using (
    exists (
      select 1 from public.workout_plans as plan
      where plan.id = workout_plan_id and plan.user_id = (select auth.uid())
    )
  );

create policy workout_day_exercises_select_own on public.workout_day_exercises
  for select to authenticated using (
    exists (
      select 1
      from public.workout_days as day
      join public.workout_plans as plan on plan.id = day.workout_plan_id
      where day.id = workout_day_id and plan.user_id = (select auth.uid())
    )
  );
create policy workout_day_exercises_insert_own on public.workout_day_exercises
  for insert to authenticated with check (
    exists (
      select 1
      from public.workout_days as day
      join public.workout_plans as plan on plan.id = day.workout_plan_id
      where day.id = workout_day_id and plan.user_id = (select auth.uid())
    )
  );
create policy workout_day_exercises_update_own on public.workout_day_exercises
  for update to authenticated using (
    exists (
      select 1
      from public.workout_days as day
      join public.workout_plans as plan on plan.id = day.workout_plan_id
      where day.id = workout_day_id and plan.user_id = (select auth.uid())
    )
  ) with check (
    exists (
      select 1
      from public.workout_days as day
      join public.workout_plans as plan on plan.id = day.workout_plan_id
      where day.id = workout_day_id and plan.user_id = (select auth.uid())
    )
  );
create policy workout_day_exercises_delete_own on public.workout_day_exercises
  for delete to authenticated using (
    exists (
      select 1
      from public.workout_days as day
      join public.workout_plans as plan on plan.id = day.workout_plan_id
      where day.id = workout_day_id and plan.user_id = (select auth.uid())
    )
  );

-- All functions run with caller privileges and are atomic as one PostgREST call.
create function public.duplicate_workout_plan(p_source_plan_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_source public.workout_plans%rowtype;
  v_new_plan_id uuid;
begin
  select * into v_source
  from public.workout_plans
  where id = p_source_plan_id and user_id = (select auth.uid());

  if not found then
    raise exception using errcode = 'P0002', message = 'Workout program not found.';
  end if;

  insert into public.workout_plans (user_id, name, description)
  values (v_source.user_id, left('Copy of ' || v_source.name, 120), v_source.description)
  returning id into v_new_plan_id;

  insert into public.workout_days (workout_plan_id, name, position)
  select v_new_plan_id, day.name, day.position
  from public.workout_days as day
  where day.workout_plan_id = p_source_plan_id
  order by day.position;

  insert into public.workout_day_exercises (
    workout_day_id, exercise_id, position, sets, target_reps,
    target_reps_min, target_reps_max, target_weight_kg, rest_seconds, notes
  )
  select new_day.id, item.exercise_id, item.position, item.sets, item.target_reps,
    item.target_reps_min, item.target_reps_max, item.target_weight_kg,
    item.rest_seconds, item.notes
  from public.workout_days as old_day
  join public.workout_days as new_day
    on new_day.workout_plan_id = v_new_plan_id and new_day.position = old_day.position
  join public.workout_day_exercises as item on item.workout_day_id = old_day.id
  where old_day.workout_plan_id = p_source_plan_id;

  return v_new_plan_id;
end;
$$;

create function public.add_workout_day(p_plan_id uuid, p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_position integer;
  v_day_id uuid;
begin
  if not exists (
    select 1 from public.workout_plans
    where id = p_plan_id and user_id = (select auth.uid())
  ) then
    raise exception using errcode = 'P0002', message = 'Workout program not found.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_plan_id::text, 0));
  select coalesce(max(position) + 1, 0) into v_position
  from public.workout_days where workout_plan_id = p_plan_id;

  insert into public.workout_days (workout_plan_id, name, position)
  values (p_plan_id, p_name, v_position)
  returning id into v_day_id;
  return v_day_id;
end;
$$;

create function public.add_workout_day_exercise(
  p_day_id uuid,
  p_exercise_id uuid,
  p_sets smallint,
  p_target_reps smallint,
  p_target_reps_min smallint default null,
  p_target_reps_max smallint default null,
  p_target_weight_kg numeric default null,
  p_rest_seconds smallint default null,
  p_notes text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_position integer;
  v_item_id uuid;
begin
  if not exists (
    select 1
    from public.workout_days day
    join public.workout_plans plan on plan.id = day.workout_plan_id
    where day.id = p_day_id and plan.user_id = (select auth.uid())
  ) then
    raise exception using errcode = 'P0002', message = 'Workout day not found.';
  end if;

  if not exists (
    select 1 from public.exercises exercise
    where exercise.id = p_exercise_id and exercise.is_active
  ) then
    raise exception using errcode = '22023', message = 'Choose an active catalog exercise.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_day_id::text, 1));
  select coalesce(max(position) + 1, 0) into v_position
  from public.workout_day_exercises where workout_day_id = p_day_id;

  insert into public.workout_day_exercises (
    workout_day_id, exercise_id, position, sets, target_reps,
    target_reps_min, target_reps_max, target_weight_kg, rest_seconds, notes
  ) values (
    p_day_id, p_exercise_id, v_position, p_sets, p_target_reps,
    p_target_reps_min, p_target_reps_max, p_target_weight_kg, p_rest_seconds, p_notes
  ) returning id into v_item_id;
  return v_item_id;
end;
$$;

create function public.reorder_workout_days(p_plan_id uuid, p_day_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
  v_max_position integer;
begin
  if not exists (
    select 1 from public.workout_plans
    where id = p_plan_id and user_id = (select auth.uid())
  ) then
    raise exception using errcode = 'P0002', message = 'Workout program not found.';
  end if;

  select count(*), coalesce(max(position), -1) into v_count, v_max_position
  from public.workout_days where workout_plan_id = p_plan_id;
  if p_day_ids is null or cardinality(p_day_ids) <> v_count
     or cardinality(p_day_ids) <> (select count(distinct id) from unnest(p_day_ids) as ids(id))
     or exists (
       select 1 from unnest(p_day_ids) as ids(id)
       where not exists (
         select 1 from public.workout_days day
         where day.id = ids.id and day.workout_plan_id = p_plan_id
       )
     ) then
    raise exception using errcode = '22023', message = 'Day order must contain every program day exactly once.';
  end if;

  update public.workout_days day
  set position = v_max_position + ids.ordinality::integer
  from unnest(p_day_ids) with ordinality as ids(id, ordinality)
  where day.id = ids.id;
  update public.workout_days day
  set position = ids.ordinality::integer - 1
  from unnest(p_day_ids) with ordinality as ids(id, ordinality)
  where day.id = ids.id;
end;
$$;

create function public.reorder_workout_day_exercises(p_day_id uuid, p_item_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
  v_max_position integer;
begin
  if not exists (
    select 1
    from public.workout_days day
    join public.workout_plans plan on plan.id = day.workout_plan_id
    where day.id = p_day_id and plan.user_id = (select auth.uid())
  ) then
    raise exception using errcode = 'P0002', message = 'Workout day not found.';
  end if;

  select count(*), coalesce(max(position), -1) into v_count, v_max_position
  from public.workout_day_exercises where workout_day_id = p_day_id;
  if p_item_ids is null or cardinality(p_item_ids) <> v_count
     or cardinality(p_item_ids) <> (select count(distinct id) from unnest(p_item_ids) as ids(id))
     or exists (
       select 1 from unnest(p_item_ids) as ids(id)
       where not exists (
         select 1 from public.workout_day_exercises item
         where item.id = ids.id and item.workout_day_id = p_day_id
       )
     ) then
    raise exception using errcode = '22023', message = 'Exercise order must contain every day exercise exactly once.';
  end if;

  update public.workout_day_exercises item
  set position = v_max_position + ids.ordinality::integer
  from unnest(p_item_ids) with ordinality as ids(id, ordinality)
  where item.id = ids.id;
  update public.workout_day_exercises item
  set position = ids.ordinality::integer - 1
  from unnest(p_item_ids) with ordinality as ids(id, ordinality)
  where item.id = ids.id;
end;
$$;

revoke all on function public.duplicate_workout_plan(uuid) from public, anon;
revoke all on function public.add_workout_day(uuid, text) from public, anon;
revoke all on function public.add_workout_day_exercise(uuid, uuid, smallint, smallint,
  smallint, smallint, numeric, smallint, text) from public, anon;
revoke all on function public.reorder_workout_days(uuid, uuid[]) from public, anon;
revoke all on function public.reorder_workout_day_exercises(uuid, uuid[]) from public, anon;
grant execute on function public.duplicate_workout_plan(uuid) to authenticated;
grant execute on function public.add_workout_day(uuid, text) to authenticated;
grant execute on function public.add_workout_day_exercise(uuid, uuid, smallint, smallint,
  smallint, smallint, numeric, smallint, text) to authenticated;
grant execute on function public.reorder_workout_days(uuid, uuid[]) to authenticated;
grant execute on function public.reorder_workout_day_exercises(uuid, uuid[]) to authenticated;
