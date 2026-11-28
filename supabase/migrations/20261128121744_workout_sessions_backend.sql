create schema fitness_private;
revoke all on schema fitness_private from public, anon, authenticated;
grant usage on schema fitness_private to authenticated;

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  source_workout_plan_id uuid
    references public.workout_plans (id) on delete set null,
  source_workout_day_id uuid
    references public.workout_days (id) on delete set null,
  workout_plan_name_snapshot text not null,
  workout_day_name_snapshot text not null,
  status text not null default 'in_progress',
  started_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  cancelled_at timestamptz,
  paused_at timestamptz,
  paused_duration_seconds integer not null default 0,
  duration_seconds integer,
  rest_started_at timestamptz,
  rest_duration_seconds smallint,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_sessions_status_check
    check (status in ('in_progress', 'completed', 'cancelled')),
  constraint workout_sessions_state_check check (
    (status = 'in_progress'
      and completed_at is null
      and cancelled_at is null
      and duration_seconds is null)
    or (status = 'completed'
      and completed_at is not null
      and cancelled_at is null
      and paused_at is null
      and duration_seconds is not null)
    or (status = 'cancelled'
      and completed_at is null
      and cancelled_at is not null
      and paused_at is null
      and duration_seconds is not null)
  ),
  constraint workout_sessions_pause_check
    check (paused_duration_seconds >= 0 and (paused_at is null or status = 'in_progress')),
  constraint workout_sessions_duration_check
    check (duration_seconds is null or duration_seconds >= 0),
  constraint workout_sessions_rest_timer_check check (
    (rest_started_at is null and rest_duration_seconds is null)
    or (rest_started_at is not null and rest_duration_seconds between 0 and 3600)
  ),
  constraint workout_sessions_notes_check
    check (notes is null or char_length(btrim(notes)) between 1 and 2000),
  constraint workout_sessions_snapshot_names_check check (
    char_length(btrim(workout_plan_name_snapshot)) between 1 and 120
    and char_length(btrim(workout_day_name_snapshot)) between 1 and 100
  )
);

create unique index workout_sessions_one_active_per_user_idx
  on public.workout_sessions (user_id)
  where status = 'in_progress';
create index workout_sessions_history_idx
  on public.workout_sessions (user_id, started_at desc, id desc)
  where status = 'completed';
create index workout_sessions_source_plan_idx
  on public.workout_sessions (source_workout_plan_id)
  where source_workout_plan_id is not null;
create index workout_sessions_source_day_idx
  on public.workout_sessions (source_workout_day_id)
  where source_workout_day_id is not null;

create table public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null
    references public.workout_sessions (id) on delete cascade,
  source_workout_day_exercise_id uuid
    references public.workout_day_exercises (id) on delete set null,
  exercise_id uuid
    references public.exercises (id) on delete set null,
  position integer not null,
  status text not null default 'pending',
  exercise_name_snapshot text not null,
  exercise_details_snapshot jsonb not null,
  source_exercise_name_snapshot text not null,
  source_exercise_snapshot jsonb not null,
  prescribed_sets smallint not null,
  target_reps smallint,
  target_reps_min smallint,
  target_reps_max smallint,
  target_weight_kg numeric(7, 2),
  rest_seconds smallint,
  prescription_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint session_exercises_position_check check (position >= 0),
  constraint session_exercises_status_check
    check (status in ('pending', 'in_progress', 'completed', 'skipped')),
  constraint session_exercises_name_snapshot_check check (
    char_length(btrim(exercise_name_snapshot)) between 1 and 120
    and char_length(btrim(source_exercise_name_snapshot)) between 1 and 120
  ),
  constraint session_exercises_snapshot_check check (
    jsonb_typeof(exercise_details_snapshot) = 'object'
    and jsonb_typeof(source_exercise_snapshot) = 'object'
  ),
  constraint session_exercises_sets_check check (prescribed_sets between 1 and 100),
  constraint session_exercises_reps_check
    check (target_reps is null or target_reps between 1 and 1000),
  constraint session_exercises_rep_range_check check (
    (target_reps_min is null and target_reps_max is null)
    or (
      target_reps_min between 1 and 1000
      and target_reps_max between 1 and 1000
      and target_reps_min <= target_reps_max
      and (target_reps is null or target_reps between target_reps_min and target_reps_max)
    )
  ),
  constraint session_exercises_weight_check
    check (target_weight_kg is null or target_weight_kg between 0 and 2000),
  constraint session_exercises_rest_check
    check (rest_seconds is null or rest_seconds between 0 and 3600),
  constraint session_exercises_notes_check
    check (prescription_notes is null or char_length(btrim(prescription_notes)) between 1 and 2000),
  constraint session_exercises_session_position_unique unique (session_id, position)
);

create index session_exercises_session_order_idx
  on public.session_exercises (session_id, position, id);
create index session_exercises_source_item_idx
  on public.session_exercises (source_workout_day_exercise_id)
  where source_workout_day_exercise_id is not null;
create index session_exercises_exercise_idx
  on public.session_exercises (exercise_id)
  where exercise_id is not null;

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null
    references public.session_exercises (id) on delete cascade,
  set_number smallint not null,
  actual_reps smallint,
  actual_weight_kg numeric(7, 2),
  is_completed boolean not null default false,
  completed_at timestamptz,
  rpe numeric(3, 1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint set_logs_number_check check (set_number between 1 and 100),
  constraint set_logs_reps_check check (actual_reps is null or actual_reps between 0 and 1000),
  constraint set_logs_weight_check
    check (actual_weight_kg is null or actual_weight_kg between 0 and 2000),
  constraint set_logs_rpe_check check (rpe is null or rpe between 1 and 10),
  constraint set_logs_completion_check check (
    is_completed = (completed_at is not null)
    and (not is_completed or actual_reps is not null)
  ),
  constraint set_logs_notes_check
    check (notes is null or char_length(btrim(notes)) between 1 and 2000),
  constraint set_logs_exercise_set_unique unique (session_exercise_id, set_number)
);

create index set_logs_exercise_order_idx
  on public.set_logs (session_exercise_id, set_number);

create function fitness_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

revoke all on function fitness_private.set_updated_at() from public, anon, authenticated;

create trigger workout_sessions_set_updated_at
  before update on public.workout_sessions
  for each row execute function fitness_private.set_updated_at();
create trigger session_exercises_set_updated_at
  before update on public.session_exercises
  for each row execute function fitness_private.set_updated_at();
create trigger set_logs_set_updated_at
  before update on public.set_logs
  for each row execute function fitness_private.set_updated_at();

alter table public.workout_sessions enable row level security;
alter table public.session_exercises enable row level security;
alter table public.set_logs enable row level security;

revoke all on table public.workout_sessions, public.session_exercises, public.set_logs
  from anon, authenticated;
grant select on table public.workout_sessions, public.session_exercises, public.set_logs
  to authenticated;

create policy workout_sessions_select_own
  on public.workout_sessions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy session_exercises_select_own
  on public.session_exercises for select to authenticated
  using (
    exists (
      select 1
      from public.workout_sessions as session
      where session.id = session_id
        and session.user_id = (select auth.uid())
    )
  );

create policy set_logs_select_own
  on public.set_logs for select to authenticated
  using (
    exists (
      select 1
      from public.session_exercises as item
      join public.workout_sessions as session on session.id = item.session_id
      where item.id = session_exercise_id
        and session.user_id = (select auth.uid())
    )
  );

create function fitness_private.exercise_snapshot(p_exercise_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', exercise.id,
    'slug', exercise.slug,
    'name', exercise.name,
    'description', exercise.description,
    'difficulty', exercise.difficulty,
    'category', jsonb_build_object('slug', category.slug, 'name', category.name),
    'instructions', coalesce((
      select jsonb_agg(
        jsonb_build_object('step_number', instruction.step_number, 'instruction', instruction.instruction)
        order by instruction.step_number
      )
      from public.exercise_instructions as instruction
      where instruction.exercise_id = exercise.id
    ), '[]'::jsonb),
    'muscle_groups', coalesce((
      select jsonb_agg(
        jsonb_build_object('name', muscle.name, 'role', assignment.target_role)
        order by assignment.target_role, muscle.name
      )
      from public.exercise_muscle_groups as assignment
      join public.muscle_groups as muscle on muscle.id = assignment.muscle_group_id
      where assignment.exercise_id = exercise.id
    ), '[]'::jsonb),
    'equipment', coalesce((
      select jsonb_agg(equipment.name order by equipment.name)
      from public.exercise_equipment as assignment
      join public.equipment as equipment on equipment.id = assignment.equipment_id
      where assignment.exercise_id = exercise.id
    ), '[]'::jsonb)
  )
  from public.exercises as exercise
  join public.exercise_categories as category on category.id = exercise.category_id
  where exercise.id = p_exercise_id;
$$;

create function fitness_private.start_workout_session(
  p_workout_plan_id uuid,
  p_workout_day_id uuid,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan_name text;
  v_day_name text;
  v_existing_session_id uuid;
  v_existing_plan_id uuid;
  v_existing_day_id uuid;
  v_session_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_notes is not null and char_length(btrim(p_notes)) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Session notes must be 1 to 2000 characters.';
  end if;

  perform 1 from public.profiles where id = v_user_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'A profile is required to start a workout.';
  end if;

  select plan.name, day.name
    into v_plan_name, v_day_name
  from public.workout_plans as plan
  join public.workout_days as day on day.workout_plan_id = plan.id
  where plan.id = p_workout_plan_id
    and day.id = p_workout_day_id
    and plan.user_id = v_user_id
  for share of plan, day;
  if not found then
    raise exception using errcode = 'P0002', message = 'The selected workout program or day was not found.';
  end if;

  perform item.id
  from public.workout_day_exercises as item
  where item.workout_day_id = p_workout_day_id
  order by item.position
  for share of item;
  if not found then
    raise exception using errcode = '22023', message = 'The selected workout day has no exercises.';
  end if;

  select session.id, session.source_workout_plan_id, session.source_workout_day_id
    into v_existing_session_id, v_existing_plan_id, v_existing_day_id
  from public.workout_sessions as session
  where session.user_id = v_user_id and session.status = 'in_progress'
  for update;
  if found then
    if v_existing_plan_id = p_workout_plan_id and v_existing_day_id = p_workout_day_id then
      return v_existing_session_id;
    end if;
    raise exception using errcode = '23505', message = 'Finish or cancel the active workout before starting another.';
  end if;

  insert into public.workout_sessions (
    user_id,
    source_workout_plan_id,
    source_workout_day_id,
    workout_plan_name_snapshot,
    workout_day_name_snapshot,
    notes
  )
  values (
    v_user_id,
    p_workout_plan_id,
    p_workout_day_id,
    v_plan_name,
    v_day_name,
    nullif(btrim(p_notes), '')
  )
  returning id into v_session_id;

  with inserted_exercises as (
    insert into public.session_exercises (
      session_id,
      source_workout_day_exercise_id,
      exercise_id,
      position,
      exercise_name_snapshot,
      exercise_details_snapshot,
      source_exercise_name_snapshot,
      source_exercise_snapshot,
      prescribed_sets,
      target_reps,
      target_reps_min,
      target_reps_max,
      target_weight_kg,
      rest_seconds,
      prescription_notes
    )
    select
      v_session_id,
      item.id,
      exercise.id,
      item.position,
      exercise.name,
      fitness_private.exercise_snapshot(exercise.id),
      exercise.name,
      fitness_private.exercise_snapshot(exercise.id),
      item.sets,
      item.target_reps,
      item.target_reps_min,
      item.target_reps_max,
      item.target_weight_kg,
      item.rest_seconds,
      item.notes
    from public.workout_day_exercises as item
    join public.exercises as exercise on exercise.id = item.exercise_id
    where item.workout_day_id = p_workout_day_id
    order by item.position
    returning id, prescribed_sets
  )
  insert into public.set_logs (session_exercise_id, set_number)
  select inserted_exercises.id, set_number.value::smallint
  from inserted_exercises
  cross join lateral generate_series(1, inserted_exercises.prescribed_sets) as set_number(value);

  return v_session_id;
end;
$$;

create function fitness_private.pause_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select * into v_session
  from public.workout_sessions
  where id = p_session_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Workout session not found.';
  end if;
  if v_session.status <> 'in_progress' then
    raise exception using errcode = '22023', message = 'Only an unfinished workout can be paused.';
  end if;
  if v_session.paused_at is null then
    update public.workout_sessions
    set paused_at = clock_timestamp(),
        rest_started_at = null,
        rest_duration_seconds = null
    where id = p_session_id;
  end if;
  return p_session_id;
end;
$$;

create function fitness_private.resume_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select * into v_session
  from public.workout_sessions
  where id = p_session_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Workout session not found.';
  end if;
  if v_session.status <> 'in_progress' then
    raise exception using errcode = '22023', message = 'Only an unfinished workout can be resumed.';
  end if;
  if v_session.paused_at is not null then
    update public.workout_sessions
    set paused_duration_seconds = paused_duration_seconds
        + greatest(0, floor(extract(epoch from (v_now - paused_at)))::integer),
        paused_at = null
    where id = p_session_id;
  end if;
  return p_session_id;
end;
$$;

create function fitness_private.finish_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz := clock_timestamp();
  v_paused_seconds integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select * into v_session
  from public.workout_sessions
  where id = p_session_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Workout session not found.';
  end if;
  if v_session.status = 'completed' then
    return p_session_id;
  end if;
  if v_session.status <> 'in_progress' then
    raise exception using errcode = '22023', message = 'A cancelled workout cannot be finished.';
  end if;

  v_paused_seconds := v_session.paused_duration_seconds
    + case when v_session.paused_at is null then 0
      else greatest(0, floor(extract(epoch from (v_now - v_session.paused_at)))::integer)
      end;

  update public.workout_sessions
  set status = 'completed',
      completed_at = v_now,
      paused_at = null,
      paused_duration_seconds = v_paused_seconds,
      duration_seconds = greatest(
        0,
        floor(extract(epoch from (v_now - started_at)))::integer - v_paused_seconds
      ),
      rest_started_at = null,
      rest_duration_seconds = null
  where id = p_session_id;

  return p_session_id;
end;
$$;

create function fitness_private.cancel_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz := clock_timestamp();
  v_paused_seconds integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select * into v_session
  from public.workout_sessions
  where id = p_session_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Workout session not found.';
  end if;
  if v_session.status = 'cancelled' then
    return p_session_id;
  end if;
  if v_session.status <> 'in_progress' then
    raise exception using errcode = '22023', message = 'A completed workout cannot be cancelled.';
  end if;

  v_paused_seconds := v_session.paused_duration_seconds
    + case when v_session.paused_at is null then 0
      else greatest(0, floor(extract(epoch from (v_now - v_session.paused_at)))::integer)
      end;

  update public.workout_sessions
  set status = 'cancelled',
      cancelled_at = v_now,
      paused_at = null,
      paused_duration_seconds = v_paused_seconds,
      duration_seconds = greatest(
        0,
        floor(extract(epoch from (v_now - started_at)))::integer - v_paused_seconds
      ),
      rest_started_at = null,
      rest_duration_seconds = null
  where id = p_session_id;

  return p_session_id;
end;
$$;

create function fitness_private.skip_session_exercise(p_session_exercise_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_status text;
  v_paused_at timestamptz;
  v_exercise_status text;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select session.id, session.status, session.paused_at, item.status
    into v_session_id, v_status, v_paused_at, v_exercise_status
  from public.session_exercises as item
  join public.workout_sessions as session on session.id = item.session_id
  where item.id = p_session_exercise_id and session.user_id = auth.uid()
  for update of session, item;
  if not found then
    raise exception using errcode = 'P0002', message = 'Session exercise not found.';
  end if;
  if v_status <> 'in_progress' or v_paused_at is not null then
    raise exception using errcode = '22023', message = 'Resume the workout before changing its exercises.';
  end if;
  if v_exercise_status = 'skipped' then
    return p_session_exercise_id;
  end if;
  if v_exercise_status = 'completed' then
    raise exception using errcode = '22023', message = 'A completed exercise cannot be skipped.';
  end if;

  update public.session_exercises set status = 'skipped'
  where id = p_session_exercise_id;
  return p_session_exercise_id;
end;
$$;

create function fitness_private.replace_session_exercise(
  p_session_exercise_id uuid,
  p_replacement_exercise_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_status text;
  v_paused_at timestamptz;
  v_exercise_status text;
  v_current_exercise_id uuid;
  v_replacement_name text;
  v_replacement_snapshot jsonb;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select session.id, session.status, session.paused_at, item.status, item.exercise_id
    into v_session_id, v_status, v_paused_at, v_exercise_status, v_current_exercise_id
  from public.session_exercises as item
  join public.workout_sessions as session on session.id = item.session_id
  where item.id = p_session_exercise_id and session.user_id = auth.uid()
  for update of session, item;
  if not found then
    raise exception using errcode = 'P0002', message = 'Session exercise not found.';
  end if;
  if v_status <> 'in_progress' or v_paused_at is not null then
    raise exception using errcode = '22023', message = 'Resume the workout before changing its exercises.';
  end if;
  if v_exercise_status in ('completed', 'skipped') then
    raise exception using errcode = '22023', message = 'Only an unfinished exercise can be replaced.';
  end if;
  if p_replacement_exercise_id = v_current_exercise_id then
    return p_session_exercise_id;
  end if;
  if exists (
    select 1 from public.set_logs
    where session_exercise_id = p_session_exercise_id
      and (
        is_completed
        or actual_reps is not null
        or actual_weight_kg is not null
        or rpe is not null
        or notes is not null
      )
  ) then
    raise exception using errcode = '22023', message = 'An exercise cannot be replaced after set data has been recorded.';
  end if;

  select exercise.name, fitness_private.exercise_snapshot(exercise.id)
    into v_replacement_name, v_replacement_snapshot
  from public.exercises as exercise
  where exercise.id = p_replacement_exercise_id and exercise.is_active;
  if not found then
    raise exception using errcode = 'P0002', message = 'The replacement exercise is unavailable.';
  end if;

  update public.session_exercises
  set exercise_id = p_replacement_exercise_id,
      exercise_name_snapshot = v_replacement_name,
      exercise_details_snapshot = v_replacement_snapshot,
      status = 'pending'
  where id = p_session_exercise_id;

  update public.set_logs
  set actual_reps = null,
      actual_weight_kg = null,
      is_completed = false,
      completed_at = null,
      rpe = null,
      notes = null
  where session_exercise_id = p_session_exercise_id;

  return p_session_exercise_id;
end;
$$;

create function fitness_private.reorder_session_exercises(
  p_session_id uuid,
  p_session_exercise_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_max_position integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  perform 1 from public.workout_sessions
  where id = p_session_id and user_id = auth.uid()
    and status = 'in_progress' and paused_at is null
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'An active workout session was not found.';
  end if;

  select count(*), coalesce(max(position), -1)
    into v_count, v_max_position
  from public.session_exercises
  where session_id = p_session_id;

  if p_session_exercise_ids is null
    or cardinality(p_session_exercise_ids) <> v_count
    or cardinality(p_session_exercise_ids) <> (
      select count(distinct exercise_id)
      from unnest(p_session_exercise_ids) as supplied(exercise_id)
    )
    or exists (
      select 1
      from unnest(p_session_exercise_ids) as supplied(exercise_id)
      where not exists (
        select 1 from public.session_exercises as item
        where item.id = supplied.exercise_id and item.session_id = p_session_id
      )
    )
  then
    raise exception using errcode = '22023', message = 'The order must contain each session exercise exactly once.';
  end if;

  update public.session_exercises as item
  set position = v_max_position + supplied.ordinality::integer
  from unnest(p_session_exercise_ids) with ordinality as supplied(id, ordinality)
  where item.id = supplied.id and item.session_id = p_session_id;

  update public.session_exercises as item
  set position = supplied.ordinality::integer - 1
  from unnest(p_session_exercise_ids) with ordinality as supplied(id, ordinality)
  where item.id = supplied.id and item.session_id = p_session_id;
end;
$$;

create function fitness_private.log_workout_set(
  p_session_exercise_id uuid,
  p_set_number smallint,
  p_actual_reps smallint,
  p_actual_weight_kg numeric,
  p_rpe numeric,
  p_notes text,
  p_is_completed boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_session_status text;
  v_paused_at timestamptz;
  v_exercise_status text;
  v_prescribed_sets smallint;
  v_set_log_id uuid;
  v_completed_at timestamptz;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_set_number not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Set number must be between 1 and 100.';
  end if;
  if p_is_completed and p_actual_reps is null then
    raise exception using errcode = '22023', message = 'Enter repetitions before completing a set.';
  end if;
  if p_notes is not null and char_length(btrim(p_notes)) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Set notes must be 1 to 2000 characters.';
  end if;

  select session.id, session.status, session.paused_at, item.status, item.prescribed_sets
    into v_session_id, v_session_status, v_paused_at, v_exercise_status, v_prescribed_sets
  from public.session_exercises as item
  join public.workout_sessions as session on session.id = item.session_id
  where item.id = p_session_exercise_id and session.user_id = auth.uid()
  for update of session, item;
  if not found then
    raise exception using errcode = 'P0002', message = 'Session exercise not found.';
  end if;
  if v_session_status <> 'in_progress' or v_paused_at is not null then
    raise exception using errcode = '22023', message = 'Resume the workout before recording a set.';
  end if;
  if v_exercise_status = 'skipped' then
    raise exception using errcode = '22023', message = 'A skipped exercise cannot receive set records.';
  end if;

  v_completed_at := case when p_is_completed then clock_timestamp() else null end;
  insert into public.set_logs (
    session_exercise_id,
    set_number,
    actual_reps,
    actual_weight_kg,
    is_completed,
    completed_at,
    rpe,
    notes
  )
  values (
    p_session_exercise_id,
    p_set_number,
    p_actual_reps,
    p_actual_weight_kg,
    p_is_completed,
    v_completed_at,
    p_rpe,
    nullif(btrim(p_notes), '')
  )
  on conflict (session_exercise_id, set_number) do update
  set actual_reps = excluded.actual_reps,
      actual_weight_kg = excluded.actual_weight_kg,
      is_completed = excluded.is_completed,
      completed_at = case
        when excluded.is_completed then coalesce(set_logs.completed_at, excluded.completed_at)
        else null
      end,
      rpe = excluded.rpe,
      notes = excluded.notes
  returning id into v_set_log_id;

  update public.session_exercises as item
  set status = case
    when not exists (
      select 1
      from public.set_logs as log
      where log.session_exercise_id = item.id
        and log.set_number <= v_prescribed_sets
        and not log.is_completed
    ) then 'completed'
    when exists (
      select 1 from public.set_logs as log
      where log.session_exercise_id = item.id and log.is_completed
    ) then 'in_progress'
    else 'pending'
  end
  where item.id = p_session_exercise_id;

  return v_set_log_id;
end;
$$;

create function fitness_private.start_rest_timer(
  p_session_id uuid,
  p_duration_seconds smallint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_duration_seconds not between 0 and 3600 then
    raise exception using errcode = '22023', message = 'Rest duration must be between 0 and 3600 seconds.';
  end if;
  update public.workout_sessions
  set rest_started_at = clock_timestamp(),
      rest_duration_seconds = p_duration_seconds
  where id = p_session_id
    and user_id = auth.uid()
    and status = 'in_progress'
    and paused_at is null;
  if not found then
    raise exception using errcode = 'P0002', message = 'An active workout session was not found.';
  end if;
  return p_session_id;
end;
$$;

create function fitness_private.stop_rest_timer(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  update public.workout_sessions
  set rest_started_at = null,
      rest_duration_seconds = null
  where id = p_session_id
    and user_id = auth.uid()
    and status = 'in_progress';
  if not found then
    raise exception using errcode = 'P0002', message = 'An active workout session was not found.';
  end if;
  return p_session_id;
end;
$$;

revoke all on all functions in schema fitness_private from public, anon, authenticated;
grant execute on function fitness_private.start_workout_session(uuid, uuid, text) to authenticated;
grant execute on function fitness_private.pause_workout_session(uuid) to authenticated;
grant execute on function fitness_private.resume_workout_session(uuid) to authenticated;
grant execute on function fitness_private.finish_workout_session(uuid) to authenticated;
grant execute on function fitness_private.cancel_workout_session(uuid) to authenticated;
grant execute on function fitness_private.skip_session_exercise(uuid) to authenticated;
grant execute on function fitness_private.replace_session_exercise(uuid, uuid) to authenticated;
grant execute on function fitness_private.reorder_session_exercises(uuid, uuid[]) to authenticated;
grant execute on function fitness_private.log_workout_set(uuid, smallint, smallint, numeric, numeric, text, boolean) to authenticated;
grant execute on function fitness_private.start_rest_timer(uuid, smallint) to authenticated;
grant execute on function fitness_private.stop_rest_timer(uuid) to authenticated;

create function public.start_workout_session(
  p_workout_plan_id uuid,
  p_workout_day_id uuid,
  p_notes text default null
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.start_workout_session($1, $2, $3); $$;

create function public.pause_workout_session(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.pause_workout_session($1); $$;

create function public.resume_workout_session(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.resume_workout_session($1); $$;

create function public.finish_workout_session(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.finish_workout_session($1); $$;

create function public.cancel_workout_session(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.cancel_workout_session($1); $$;

create function public.skip_session_exercise(p_session_exercise_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.skip_session_exercise($1); $$;

create function public.replace_session_exercise(
  p_session_exercise_id uuid,
  p_replacement_exercise_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.replace_session_exercise($1, $2); $$;

create function public.reorder_session_exercises(
  p_session_id uuid,
  p_session_exercise_ids uuid[]
)
returns void
language sql
security invoker
set search_path = ''
as $$ select fitness_private.reorder_session_exercises($1, $2); $$;

create function public.log_workout_set(
  p_session_exercise_id uuid,
  p_set_number smallint,
  p_actual_reps smallint,
  p_actual_weight_kg numeric,
  p_rpe numeric,
  p_notes text,
  p_is_completed boolean
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.log_workout_set($1, $2, $3, $4, $5, $6, $7); $$;

create function public.start_rest_timer(
  p_session_id uuid,
  p_duration_seconds smallint
)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.start_rest_timer($1, $2); $$;

create function public.stop_rest_timer(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select fitness_private.stop_rest_timer($1); $$;

revoke all on function public.start_workout_session(uuid, uuid, text) from public, anon;
revoke all on function public.pause_workout_session(uuid) from public, anon;
revoke all on function public.resume_workout_session(uuid) from public, anon;
revoke all on function public.finish_workout_session(uuid) from public, anon;
revoke all on function public.cancel_workout_session(uuid) from public, anon;
revoke all on function public.skip_session_exercise(uuid) from public, anon;
revoke all on function public.replace_session_exercise(uuid, uuid) from public, anon;
revoke all on function public.reorder_session_exercises(uuid, uuid[]) from public, anon;
revoke all on function public.log_workout_set(uuid, smallint, smallint, numeric, numeric, text, boolean) from public, anon;
revoke all on function public.start_rest_timer(uuid, smallint) from public, anon;
revoke all on function public.stop_rest_timer(uuid) from public, anon;

grant execute on function public.start_workout_session(uuid, uuid, text) to authenticated;
grant execute on function public.pause_workout_session(uuid) to authenticated;
grant execute on function public.resume_workout_session(uuid) to authenticated;
grant execute on function public.finish_workout_session(uuid) to authenticated;
grant execute on function public.cancel_workout_session(uuid) to authenticated;
grant execute on function public.skip_session_exercise(uuid) to authenticated;
grant execute on function public.replace_session_exercise(uuid, uuid) to authenticated;
grant execute on function public.reorder_session_exercises(uuid, uuid[]) to authenticated;
grant execute on function public.log_workout_set(uuid, smallint, smallint, numeric, numeric, text, boolean) to authenticated;
grant execute on function public.start_rest_timer(uuid, smallint) to authenticated;
grant execute on function public.stop_rest_timer(uuid) to authenticated;