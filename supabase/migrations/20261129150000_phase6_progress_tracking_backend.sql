-- Phase 6.3: progress tracking backend and database.
-- This migration is additive. It preserves existing workout history and user data.

alter table public.exercises
  add column if not exists performance_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'exercises_performance_type_check'
      and conrelid = 'public.exercises'::regclass
  ) then
    alter table public.exercises
      add constraint exercises_performance_type_check
      check (performance_type is null or performance_type in (
        'weight_reps', 'bodyweight_reps', 'timed', 'distance', 'distance_timed'
      ));
  end if;
end $$;

-- Reviewed backfill for the current seeded catalog. Unknown/future catalog
-- entries remain null until explicitly classified.
update public.exercises
set performance_type = case
  when slug in (
    'push-up', 'pike-push-up', 'close-grip-push-up',
    'bodyweight-squat', 'reverse-lunge', 'glute-bridge',
    'hip-thrust', 'plank', 'dead-bug', 'bench-dip'
  ) then 'bodyweight_reps'
  else 'weight_reps'
end
where slug in (
  'push-up', 'dumbbell-bench-press', 'barbell-bench-press',
  'bent-over-dumbbell-row', 'lat-pulldown', 'inverted-row',
  'pike-push-up', 'dumbbell-shoulder-press', 'lateral-raise',
  'dumbbell-curl', 'hammer-curl', 'resistance-band-curl',
  'bench-dip', 'overhead-dumbbell-extension', 'close-grip-push-up',
  'bodyweight-squat', 'goblet-squat', 'romanian-deadlift',
  'reverse-lunge', 'glute-bridge', 'hip-thrust',
  'resistance-band-kickback', 'plank', 'dead-bug'
);

-- The current catalog contains no timed/distance seed rows. Keep a safe,
-- reviewable fallback for any future/custom row while preventing null values.
update public.exercises
set performance_type = 'weight_reps'
where performance_type is null;

alter table public.exercises
  alter column performance_type set not null;

alter table public.profiles
  add column if not exists timezone text not null default 'UTC';

grant update (timezone) on table public.profiles to authenticated;

alter table public.session_exercises
  add column if not exists exercise_slug_snapshot text,
  add column if not exists performance_type text;

update public.session_exercises as item
set exercise_slug_snapshot = coalesce(exercise.slug, item.exercise_details_snapshot->>'slug'),
    performance_type = coalesce(exercise.performance_type, 'weight_reps')
from public.exercises as exercise
where item.exercise_id = exercise.id
  and (item.exercise_slug_snapshot is null or item.performance_type is null);

update public.session_exercises
set exercise_slug_snapshot = coalesce(exercise_slug_snapshot, exercise_details_snapshot->>'slug'),
    performance_type = coalesce(performance_type, 'weight_reps')
where exercise_slug_snapshot is null or performance_type is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'session_exercises_historical_identity_check'
      and conrelid = 'public.session_exercises'::regclass
  ) then
    alter table public.session_exercises
      add constraint session_exercises_historical_identity_check
      check (
        char_length(btrim(exercise_slug_snapshot)) between 1 and 120
        and performance_type in (
          'weight_reps', 'bodyweight_reps', 'timed', 'distance', 'distance_timed'
        )
      );
  end if;
end $$;

alter table public.session_exercises
  alter column exercise_slug_snapshot set not null,
  alter column performance_type set not null;

alter table public.set_logs
  add column if not exists actual_duration_seconds integer,
  add column if not exists actual_distance_meters numeric(10,2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'set_logs_duration_check'
      and conrelid = 'public.set_logs'::regclass
  ) then
    alter table public.set_logs
      add constraint set_logs_duration_check
      check (actual_duration_seconds is null or actual_duration_seconds between 0 and 86400),
      add constraint set_logs_distance_check
      check (actual_distance_meters is null or actual_distance_meters between 0 and 1000000);
  end if;
end $$;

alter table public.body_measurements
  drop constraint if exists body_measurements_type_check,
  drop constraint if exists body_measurements_value_check;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'body_measurements_type_check'
      and conrelid = 'public.body_measurements'::regclass
  ) then
    alter table public.body_measurements
      add constraint body_measurements_type_check
      check (measurement_type in (
        'height', 'weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs'
      )),
      add constraint body_measurements_value_unit_check
      check (
        (measurement_type = 'height' and unit in ('cm', 'in')
          and value between 60 and 250 and unit = 'cm')
        or (measurement_type = 'height' and unit = 'in'
          and value between 23.62 and 98.43)
        or (measurement_type = 'weight' and unit = 'kg'
          and value between 20 and 500)
        or (measurement_type = 'weight' and unit = 'lb'
          and value between 44.09 and 1102.31)
        or (measurement_type = 'body_fat' and unit = '%'
          and value between 1 and 75)
        or (measurement_type in ('chest', 'waist', 'hips', 'arms', 'thighs')
          and unit = 'cm' and value between 10 and 300)
        or (measurement_type in ('chest', 'waist', 'hips', 'arms', 'thighs')
          and unit = 'in' and value between 3.94 and 118.11)
      ),
      add constraint body_measurements_date_check
      check (measured_at <= clock_timestamp());
  end if;
end $$;

create index if not exists body_measurements_user_type_date_idx
  on public.body_measurements (user_id, measurement_type, measured_at desc, id desc);
create index if not exists workout_sessions_user_completed_at_idx
  on public.workout_sessions (user_id, completed_at desc, id desc)
  where status = 'completed';
create index if not exists session_exercises_slug_session_idx
  on public.session_exercises (exercise_slug_snapshot, session_id, id);
create index if not exists set_logs_completed_exercise_idx
  on public.set_logs (session_exercise_id, is_completed, completed_at)
  where is_completed;

alter table public.fitness_goals
  add column if not exists goal_type text,
  add column if not exists exercise_id uuid references public.exercises(id) on delete set null,
  add column if not exists exercise_slug_snapshot text,
  add column if not exists body_measurement_type text,
  add column if not exists target_direction text,
  add column if not exists completed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'fitness_goals_progress_fields_check'
      and conrelid = 'public.fitness_goals'::regclass
  ) then
    alter table public.fitness_goals
      add constraint fitness_goals_progress_fields_check
      check (
        (goal_type is null)
        or goal_type in (
          'weight_target', 'workout_count', 'weekly_training_days',
          'exercise_performance', 'body_measurement_target'
        )
      ),
      add constraint fitness_goals_measurement_type_check
      check (
        body_measurement_type is null
        or body_measurement_type in (
          'height', 'weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs'
        )
      ),
      add constraint fitness_goals_target_direction_check
      check (
        target_direction is null
        or target_direction in ('lose', 'gain', 'maintain')
      ),
      add constraint fitness_goals_completion_check
      check (
        (status = 'completed' and completed_at is not null)
        or (status <> 'completed' and completed_at is null)
      ),
      add constraint fitness_goals_source_check
      check (
        (goal_type in ('weight_target', 'body_measurement_target')
          and body_measurement_type is not null)
        or (goal_type = 'exercise_performance'
          and (exercise_id is not null or char_length(btrim(exercise_slug_snapshot)) between 1 and 120))
        or (goal_type in ('workout_count', 'weekly_training_days')
          and exercise_id is null
          and body_measurement_type is null)
        or goal_type is null
      );
  end if;
end $$;

create index if not exists fitness_goals_user_status_target_idx
  on public.fitness_goals (user_id, status, target_date);
create index if not exists fitness_goals_user_type_status_idx
  on public.fitness_goals (user_id, goal_type, status);
create index if not exists fitness_goals_exercise_slug_idx
  on public.fitness_goals (exercise_slug_snapshot)
  where exercise_slug_snapshot is not null;

alter table public.fitness_goals
  drop constraint if exists fitness_goals_source_check;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'fitness_goals_source_check'
      and conrelid = 'public.fitness_goals'::regclass
  ) then
    alter table public.fitness_goals
      add constraint fitness_goals_source_check
      check (
        goal_type is null
        or (
          goal_type = 'weight_target'
          and body_measurement_type = 'weight'
          and target_direction in ('lose', 'gain', 'maintain')
        )
        or (
          goal_type = 'body_measurement_target'
          and body_measurement_type in (
            'height', 'weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs'
          )
        )
        or (
          goal_type = 'exercise_performance'
          and (exercise_id is not null or char_length(btrim(exercise_slug_snapshot)) between 1 and 120)
        )
        or (
          goal_type in ('workout_count', 'weekly_training_days')
          and exercise_id is null
          and body_measurement_type is null
        )
      );
  end if;
end $$;

grant usage on schema public to authenticated;
grant insert (
  user_id, goal_type, exercise_id, exercise_slug_snapshot, body_measurement_type,
  target_direction, title, target_value, target_unit, start_date, target_date, status, completed_at
) on table public.fitness_goals to authenticated;
grant update (
  goal_type, exercise_id, exercise_slug_snapshot, body_measurement_type,
  target_direction, title, target_value, target_unit, start_date, target_date, status, completed_at
) on table public.fitness_goals to authenticated;

create or replace function public.create_progress_goal(
  p_goal_type text,
  p_title text,
  p_target_value numeric,
  p_target_unit text,
  p_start_date date,
  p_target_date date,
  p_exercise_id uuid default null,
  p_exercise_slug_snapshot text default null,
  p_body_measurement_type text default null,
  p_target_direction text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal_id uuid;
  v_slug text := nullif(btrim(p_exercise_slug_snapshot), '');
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_goal_type not in (
    'weight_target', 'workout_count', 'weekly_training_days',
    'exercise_performance', 'body_measurement_target'
  ) then
    raise exception using errcode = '22023', message = 'Invalid goal type.';
  end if;
  if p_goal_type = 'weight_target'
    and (p_body_measurement_type is distinct from 'weight'
      or p_target_direction not in ('lose', 'gain', 'maintain')) then
    raise exception using errcode = '22023',
      message = 'Weight goals require weight measurement type and target direction.';
  end if;
  if char_length(btrim(p_title)) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Goal title must be 1 to 100 characters.';
  end if;
  if p_target_value is not null and p_target_value <= 0 then
    raise exception using errcode = '22023', message = 'Target value must be positive.';
  end if;
  if p_target_date is not null and p_target_date < p_start_date then
    raise exception using errcode = '22023', message = 'Target date cannot precede start date.';
  end if;

  if p_goal_type = 'exercise_performance' then
    if p_exercise_id is not null then
      select exercise.slug into v_slug
      from public.exercises as exercise
      where exercise.id = p_exercise_id;
      if not found then
        raise exception using errcode = 'P0002', message = 'Exercise not found.';
      end if;
    elsif v_slug is null then
      raise exception using errcode = '22023', message = 'Exercise performance goals require an exercise.';
    end if;
  end if;

  insert into public.fitness_goals (
    user_id, goal_type, title, target_value, target_unit,
    start_date, target_date, exercise_id, exercise_slug_snapshot,
    body_measurement_type, target_direction, status
  ) values (
    v_user_id, p_goal_type, btrim(p_title), p_target_value, p_target_unit,
    p_start_date, p_target_date, p_exercise_id, v_slug,
    p_body_measurement_type, p_target_direction, 'active'
  )
  returning id into v_goal_id;

  return v_goal_id;
end;
$$;

create or replace function public.update_progress_goal(
  p_goal_id uuid,
  p_title text,
  p_target_value numeric,
  p_target_unit text,
  p_start_date date,
  p_target_date date,
  p_status text,
  p_target_direction text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_goal public.fitness_goals%rowtype;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_status not in ('active', 'completed', 'paused', 'archived') then
    raise exception using errcode = '22023', message = 'Invalid goal status.';
  end if;
  if p_target_direction is not null
    and p_target_direction not in ('lose', 'gain', 'maintain') then
    raise exception using errcode = '22023', message = 'Invalid target direction.';
  end if;

  select * into v_goal
  from public.fitness_goals
  where id = p_goal_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Goal not found.';
  end if;
  if p_target_date is not null and p_target_date < p_start_date then
    raise exception using errcode = '22023', message = 'Target date cannot precede start date.';
  end if;

  update public.fitness_goals
  set title = btrim(p_title),
      target_value = p_target_value,
      target_unit = p_target_unit,
      start_date = p_start_date,
      target_date = p_target_date,
      status = p_status,
      target_direction = p_target_direction,
      completed_at = case when p_status = 'completed' then coalesce(completed_at, clock_timestamp()) else null end
  where id = p_goal_id and user_id = auth.uid();

  return p_goal_id;
end;
$$;

create or replace function public.delete_progress_goal(p_goal_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  delete from public.fitness_goals
  where id = p_goal_id and user_id = auth.uid();
  if not found then
    raise exception using errcode = 'P0002', message = 'Goal not found.';
  end if;
end;
$$;

create or replace function public.create_body_measurement(
  p_measurement_type text,
  p_value numeric,
  p_unit text,
  p_measured_at timestamptz default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_measured_at is not null and p_measured_at > clock_timestamp() then
    raise exception using errcode = '22023', message = 'Measurement date cannot be in the future.';
  end if;

  insert into public.body_measurements (
    user_id, measurement_type, value, unit, measured_at
  ) values (
    v_user_id, p_measurement_type, p_value, p_unit,
    coalesce(p_measured_at, clock_timestamp())
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.update_body_measurement(
  p_measurement_id uuid,
  p_measurement_type text,
  p_value numeric,
  p_unit text,
  p_measured_at timestamptz
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_measured_at > clock_timestamp() then
    raise exception using errcode = '22023', message = 'Measurement date cannot be in the future.';
  end if;

  update public.body_measurements
  set measurement_type = p_measurement_type,
      value = p_value,
      unit = p_unit,
      measured_at = p_measured_at
  where id = p_measurement_id and user_id = auth.uid();
  if not found then
    raise exception using errcode = 'P0002', message = 'Measurement not found.';
  end if;
  return p_measurement_id;
end;
$$;

create or replace function public.delete_body_measurement(p_measurement_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  delete from public.body_measurements
  where id = p_measurement_id and user_id = auth.uid();
  if not found then
    raise exception using errcode = 'P0002', message = 'Measurement not found.';
  end if;
end;
$$;

create or replace function public.get_progress_summary(
  p_timezone text default 'UTC',
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_from timestamptz := coalesce(p_from, '-infinity'::timestamptz);
  v_to timestamptz := coalesce(p_to, 'infinity'::timestamptz);
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception using errcode = '22023', message = 'Invalid timezone.';
  end if;

  return (
    select jsonb_build_object(
      'total_completed_workouts', count(*),
      'total_duration_seconds', coalesce(sum(session.duration_seconds), 0),
      'average_duration_seconds',
        case when count(session.duration_seconds) = 0 then 0
          else round(avg(session.duration_seconds))::integer end,
      'completed_exercise_count',
        (select count(distinct item.id)
         from public.session_exercises item
         join public.workout_sessions owned on owned.id = item.session_id
         where owned.user_id = v_user_id
           and owned.status = 'completed'
           and owned.completed_at >= v_from and owned.completed_at < v_to
           and exists (
             select 1 from public.set_logs log
             where log.session_exercise_id = item.id and log.is_completed
           )),
      'completed_set_count',
        (select count(*)
         from public.set_logs log
         join public.session_exercises item on item.id = log.session_exercise_id
         join public.workout_sessions owned on owned.id = item.session_id
         where owned.user_id = v_user_id
           and owned.status = 'completed'
           and owned.completed_at >= v_from and owned.completed_at < v_to
           and log.is_completed),
      'weighted_volume_kg',
        (select coalesce(sum(log.actual_reps * log.actual_weight_kg), 0)
         from public.set_logs log
         join public.session_exercises item on item.id = log.session_exercise_id
         join public.workout_sessions owned on owned.id = item.session_id
         where owned.user_id = v_user_id
           and owned.status = 'completed'
           and owned.completed_at >= v_from and owned.completed_at < v_to
           and log.is_completed
           and item.performance_type = 'weight_reps'
           and log.actual_reps > 0
           and log.actual_weight_kg > 0),
      'active_training_days',
        count(distinct ((session.completed_at at time zone p_timezone)::date))
    )
    from public.workout_sessions session
    where session.user_id = v_user_id
      and session.status = 'completed'
      and session.completed_at >= v_from
      and session.completed_at < v_to
  );
end;
$$;

create or replace function public.get_activity_by_period(
  p_period text,
  p_timezone text default 'UTC',
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_from timestamptz := coalesce(p_from, '-infinity'::timestamptz);
  v_to timestamptz := coalesce(p_to, 'infinity'::timestamptz);
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_period not in ('week', 'month') then
    raise exception using errcode = '22023', message = 'Period must be week or month.';
  end if;
  if not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception using errcode = '22023', message = 'Invalid timezone.';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'period_start', period_start,
      'workout_count', workout_count,
      'duration_seconds', duration_seconds,
      'training_days', training_days
    ) order by period_start), '[]'::jsonb)
    from (
      select
        case
          when p_period = 'week'
            then date_trunc('week', session.completed_at at time zone p_timezone)::timestamp
          else date_trunc('month', session.completed_at at time zone p_timezone)::timestamp
        end as period_start,
        count(*)::integer as workout_count,
        coalesce(sum(session.duration_seconds), 0)::integer as duration_seconds,
        count(distinct ((session.completed_at at time zone p_timezone)::date))::integer as training_days
      from public.workout_sessions session
      where session.user_id = v_user_id
        and session.status = 'completed'
        and session.completed_at >= v_from
        and session.completed_at < v_to
      group by 1
    ) periods
  );
end;
$$;

create or replace function public.get_exercise_history(
  p_exercise_slug text,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_cursor_completed_at timestamptz default null,
  p_cursor_log_id uuid default null,
  p_limit integer default 50
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  return (
    select coalesce(jsonb_agg(row_json order by completed_at desc, log_id desc), '[]'::jsonb)
    from (
      select
        log.completed_at,
        log.id as log_id,
        jsonb_build_object(
          'session_id', session.id,
          'log_id', log.id,
          'completed_at', log.completed_at,
          'set_number', log.set_number,
          'actual_reps', log.actual_reps,
          'actual_weight_kg', log.actual_weight_kg,
          'actual_duration_seconds', log.actual_duration_seconds,
          'actual_distance_meters', log.actual_distance_meters,
          'rpe', log.rpe,
          'exercise_name', item.exercise_name_snapshot,
          'performance_type', item.performance_type
        ) as row_json
      from public.set_logs log
      join public.session_exercises item on item.id = log.session_exercise_id
      join public.workout_sessions session on session.id = item.session_id
      where session.user_id = v_user_id
        and session.status = 'completed'
        and item.exercise_slug_snapshot = p_exercise_slug
        and log.is_completed
        and (p_from is null or log.completed_at >= p_from)
        and (p_to is null or log.completed_at < p_to)
        and (
          p_cursor_completed_at is null
          or (log.completed_at, log.id) < (p_cursor_completed_at, p_cursor_log_id)
        )
      order by log.completed_at desc, log.id desc
      limit v_limit
    ) history
  );
end;
$$;

create or replace function public.get_personal_records(p_exercise_slug text default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  return (
    select coalesce(jsonb_agg(record_row order by exercise_slug), '[]'::jsonb)
    from (
      select
        item.exercise_slug_snapshot as exercise_slug,
        item.exercise_name_snapshot as exercise_name,
        item.performance_type,
        max(log.actual_weight_kg) filter (
          where item.performance_type = 'weight_reps' and log.actual_weight_kg > 0
        ) as max_weight_kg,
        max(log.actual_reps) filter (
          where item.performance_type in ('weight_reps', 'bodyweight_reps')
            and log.actual_reps > 0
        ) as max_reps,
        max(log.actual_duration_seconds) filter (
          where item.performance_type in ('timed', 'distance_timed')
            and log.actual_duration_seconds is not null
        ) as longest_duration_seconds,
        max(log.actual_distance_meters) filter (
          where item.performance_type in ('distance', 'distance_timed')
            and log.actual_distance_meters is not null
        ) as longest_distance_meters,
        max(
          log.actual_weight_kg * (1 + log.actual_reps::numeric / 30)
        ) filter (
          where item.performance_type = 'weight_reps'
            and log.actual_weight_kg > 0
            and log.actual_reps between 1 and 10
        ) as estimated_one_rep_max_kg
      from public.set_logs log
      join public.session_exercises item on item.id = log.session_exercise_id
      join public.workout_sessions session on session.id = item.session_id
      where session.user_id = v_user_id
        and session.status = 'completed'
        and log.is_completed
        and (p_exercise_slug is null or item.exercise_slug_snapshot = p_exercise_slug)
      group by item.exercise_slug_snapshot, item.exercise_name_snapshot, item.performance_type
    ) record_row
  );
end;
$$;

create or replace function public.get_body_measurement_history(
  p_measurement_type text,
  p_cursor_measured_at timestamptz default null,
  p_cursor_id uuid default null,
  p_limit integer default 50
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', measurement.id,
      'user_id', measurement.user_id,
      'measurement_type', measurement.measurement_type,
      'value', measurement.value,
      'unit', measurement.unit,
      'measured_at', measurement.measured_at
    ) order by measurement.measured_at desc, measurement.id desc), '[]'::jsonb)
    from (
      select *
      from public.body_measurements
      where user_id = v_user_id
        and measurement_type = p_measurement_type
        and (
          p_cursor_measured_at is null
          or (measured_at, id) < (p_cursor_measured_at, p_cursor_id)
        )
      order by measured_at desc, id desc
      limit v_limit
    ) measurement
  );
end;
$$;

revoke all on function public.create_progress_goal(text, text, numeric, text, date, date, uuid, text, text, text)
  from public, anon;
revoke all on function public.update_progress_goal(uuid, text, numeric, text, date, date, text, text)
  from public, anon;
revoke all on function public.delete_progress_goal(uuid) from public, anon;
revoke all on function public.create_body_measurement(text, numeric, text, timestamptz) from public, anon;
revoke all on function public.update_body_measurement(uuid, text, numeric, text, timestamptz) from public, anon;
revoke all on function public.delete_body_measurement(uuid) from public, anon;

grant execute on function public.create_progress_goal(text, text, numeric, text, date, date, uuid, text, text, text) to authenticated;
grant execute on function public.update_progress_goal(uuid, text, numeric, text, date, date, text, text) to authenticated;
grant execute on function public.delete_progress_goal(uuid) to authenticated;
grant execute on function public.create_body_measurement(text, numeric, text, timestamptz) to authenticated;
grant execute on function public.update_body_measurement(uuid, text, numeric, text, timestamptz) to authenticated;
grant execute on function public.delete_body_measurement(uuid) to authenticated;

revoke all on function public.get_progress_summary(text, timestamptz, timestamptz)
  from public, anon;
revoke all on function public.get_activity_by_period(text, text, timestamptz, timestamptz)
  from public, anon;
revoke all on function public.get_exercise_history(text, timestamptz, timestamptz, timestamptz, uuid, integer)
  from public, anon;
revoke all on function public.get_personal_records(text) from public, anon;
revoke all on function public.get_body_measurement_history(text, timestamptz, uuid, integer) from public, anon;

grant execute on function public.get_progress_summary(text, timestamptz, timestamptz) to authenticated;
grant execute on function public.get_activity_by_period(text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.get_exercise_history(text, timestamptz, timestamptz, timestamptz, uuid, integer) to authenticated;
grant execute on function public.get_personal_records(text) to authenticated;
grant execute on function public.get_body_measurement_history(text, timestamptz, uuid, integer) to authenticated;

create or replace function fitness_private.exercise_snapshot(p_exercise_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', exercise.id,
    'slug', exercise.slug,
    'performance_type', exercise.performance_type,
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

create or replace function fitness_private.start_workout_session(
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
    user_id, source_workout_plan_id, source_workout_day_id,
    workout_plan_name_snapshot, workout_day_name_snapshot, notes
  ) values (
    v_user_id, p_workout_plan_id, p_workout_day_id,
    v_plan_name, v_day_name, nullif(btrim(p_notes), '')
  )
  returning id into v_session_id;

  with inserted_exercises as (
    insert into public.session_exercises (
      session_id, source_workout_day_exercise_id, exercise_id, position,
      exercise_name_snapshot, exercise_details_snapshot,
      source_exercise_name_snapshot, source_exercise_snapshot,
      exercise_slug_snapshot, performance_type,
      prescribed_sets, target_reps, target_reps_min, target_reps_max,
      target_weight_kg, rest_seconds, prescription_notes
    )
    select
      v_session_id, item.id, exercise.id, item.position,
      exercise.name, fitness_private.exercise_snapshot(exercise.id),
      exercise.name, fitness_private.exercise_snapshot(exercise.id),
      exercise.slug, exercise.performance_type,
      item.sets, item.target_reps, item.target_reps_min, item.target_reps_max,
      item.target_weight_kg, item.rest_seconds, item.notes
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

revoke all on function fitness_private.exercise_snapshot(uuid) from public, anon, authenticated;
revoke all on function fitness_private.start_workout_session(uuid, uuid, text) from public, anon, authenticated;

grant execute on function fitness_private.exercise_snapshot(uuid) to authenticated;
grant execute on function fitness_private.start_workout_session(uuid, uuid, text) to authenticated;

create or replace function fitness_private.log_exercise_performance_set(
  p_session_exercise_id uuid,
  p_set_number smallint,
  p_actual_reps smallint,
  p_actual_weight_kg numeric,
  p_actual_duration_seconds integer,
  p_actual_distance_meters numeric,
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
  v_session public.workout_sessions%rowtype;
  v_item public.session_exercises%rowtype;
  v_set_id uuid;
  v_completed_at timestamptz;
  v_notes text := nullif(btrim(p_notes), '');
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select item.* into v_item
  from public.session_exercises item
  join public.workout_sessions session on session.id = item.session_id
  where item.id = p_session_exercise_id
    and session.user_id = auth.uid()
  for update of item, session;
  if not found then
    raise exception using errcode = 'P0002', message = 'Session exercise not found.';
  end if;

  select session.* into v_session
  from public.workout_sessions session
  where session.id = v_item.session_id
    and session.user_id = auth.uid()
  for update;

  if v_session.status <> 'in_progress' or v_session.paused_at is not null then
    raise exception using errcode = '22023', message = 'Resume the workout before recording a set.';
  end if;
  if v_item.status = 'skipped' then
    raise exception using errcode = '22023', message = 'A skipped exercise cannot receive set records.';
  end if;
  if p_set_number not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Set number must be between 1 and 100.';
  end if;
  if p_actual_reps is not null and p_actual_reps not between 0 and 1000 then
    raise exception using errcode = '22023', message = 'Invalid repetitions.';
  end if;
  if p_actual_weight_kg is not null and p_actual_weight_kg not between 0 and 2000 then
    raise exception using errcode = '22023', message = 'Invalid weight.';
  end if;
  if p_actual_duration_seconds is not null and p_actual_duration_seconds not between 0 and 86400 then
    raise exception using errcode = '22023', message = 'Invalid duration.';
  end if;
  if p_actual_distance_meters is not null and p_actual_distance_meters not between 0 and 1000000 then
    raise exception using errcode = '22023', message = 'Invalid distance.';
  end if;
  if p_rpe is not null and p_rpe not between 1 and 10 then
    raise exception using errcode = '22023', message = 'RPE must be between 1 and 10.';
  end if;
  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception using errcode = '22023', message = 'Set notes must be 1 to 2000 characters.';
  end if;

  if p_is_completed then
    if v_item.performance_type in ('weight_reps', 'bodyweight_reps')
      and p_actual_reps is null then
      raise exception using errcode = '22023', message = 'Enter repetitions before completing a set.';
    end if;
    if v_item.performance_type in ('timed', 'distance_timed')
      and p_actual_duration_seconds is null then
      raise exception using errcode = '22023', message = 'Enter duration before completing a timed set.';
    end if;
    if v_item.performance_type in ('distance', 'distance_timed')
      and p_actual_distance_meters is null then
      raise exception using errcode = '22023', message = 'Enter distance before completing a distance set.';
    end if;
  end if;

  v_completed_at := case when p_is_completed then clock_timestamp() else null end;

  insert into public.set_logs (
    session_exercise_id, set_number, actual_reps, actual_weight_kg,
    actual_duration_seconds, actual_distance_meters, is_completed,
    completed_at, rpe, notes
  ) values (
    p_session_exercise_id, p_set_number, p_actual_reps, p_actual_weight_kg,
    p_actual_duration_seconds, p_actual_distance_meters, p_is_completed,
    v_completed_at, p_rpe, v_notes
  )
  on conflict (session_exercise_id, set_number) do update set
    actual_reps = excluded.actual_reps,
    actual_weight_kg = excluded.actual_weight_kg,
    actual_duration_seconds = excluded.actual_duration_seconds,
    actual_distance_meters = excluded.actual_distance_meters,
    is_completed = excluded.is_completed,
    completed_at = case
      when excluded.is_completed then coalesce(set_logs.completed_at, excluded.completed_at)
      else null
    end,
    rpe = excluded.rpe,
    notes = excluded.notes
  returning id into v_set_id;

  update public.session_exercises item
  set status = case
    when not exists (
      select 1 from public.set_logs log
      where log.session_exercise_id = item.id
    ) then 'pending'
    when exists (
      select 1 from public.set_logs log
      where log.session_exercise_id = item.id and log.is_completed
    ) then 'completed'
    else 'in_progress'
  end
  where item.id = p_session_exercise_id;

  return v_set_id;
end;
$$;

create or replace function public.log_exercise_performance_set(
  p_session_exercise_id uuid,
  p_set_number smallint,
  p_actual_reps smallint default null,
  p_actual_weight_kg numeric default null,
  p_actual_duration_seconds integer default null,
  p_actual_distance_meters numeric default null,
  p_rpe numeric default null,
  p_notes text default null,
  p_is_completed boolean default false
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.log_exercise_performance_set(
    $1, $2, $3, $4, $5, $6, $7, $8, $9
  );
$$;

revoke all on function fitness_private.log_exercise_performance_set(
  uuid, smallint, smallint, numeric, integer, numeric, numeric, text, boolean
) from public, anon, authenticated;
revoke all on function public.log_exercise_performance_set(
  uuid, smallint, smallint, numeric, integer, numeric, numeric, text, boolean
) from public, anon;

grant execute on function fitness_private.log_exercise_performance_set(
  uuid, smallint, smallint, numeric, integer, numeric, numeric, text, boolean
) to authenticated;
grant execute on function public.log_exercise_performance_set(
  uuid, smallint, smallint, numeric, integer, numeric, numeric, text, boolean
) to authenticated;

create or replace function public.get_goal_progress(p_goal_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal public.fitness_goals%rowtype;
  v_current numeric;
  v_reached boolean := false;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  select * into v_goal
  from public.fitness_goals
  where id = p_goal_id and user_id = v_user_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Goal not found.';
  end if;

  if v_goal.goal_type = 'workout_count' then
    select count(*)::numeric into v_current
    from public.workout_sessions
    where user_id = v_user_id
      and status = 'completed'
      and completed_at >= v_goal.start_date::timestamptz
      and (v_goal.target_date is null or completed_at < (v_goal.target_date + 1)::timestamptz);
  elsif v_goal.goal_type = 'weekly_training_days' then
    select max(training_days)::numeric
    into v_current
    from (
      select count(distinct (completed_at::date))::integer as training_days
      from public.workout_sessions
      where user_id = v_user_id
        and status = 'completed'
        and completed_at >= v_goal.start_date::timestamptz
        and (v_goal.target_date is null or completed_at < (v_goal.target_date + 1)::timestamptz)
      group by date_trunc('week', completed_at)
    ) weekly;
  elsif v_goal.goal_type in ('weight_target', 'body_measurement_target') then
    select
      case
        when measurement.unit = 'kg' then measurement.value
        when measurement.unit = 'lb' then measurement.value / 2.2046226218
        when measurement.unit = 'in' then measurement.value * 2.54
        else measurement.value
      end
    into v_current
    from public.body_measurements measurement
    where measurement.user_id = v_user_id
      and measurement.measurement_type =
        coalesce(v_goal.body_measurement_type,
          case when v_goal.goal_type = 'weight_target' then 'weight' end)
      and measurement.measured_at >= v_goal.start_date::timestamptz
      and (v_goal.target_date is null
        or measurement.measured_at < (v_goal.target_date + 1)::timestamptz)
    order by measurement.measured_at desc, measurement.id desc
    limit 1;
  elsif v_goal.goal_type = 'exercise_performance' then
    select
      coalesce(
        max(log.actual_weight_kg) filter (where item.performance_type = 'weight_reps'),
        max(log.actual_reps) filter (where item.performance_type in ('weight_reps', 'bodyweight_reps')),
        max(log.actual_duration_seconds) filter (where item.performance_type in ('timed', 'distance_timed')),
        max(log.actual_distance_meters) filter (where item.performance_type in ('distance', 'distance_timed'))
      )
    into v_current
    from public.set_logs log
    join public.session_exercises item on item.id = log.session_exercise_id
    join public.workout_sessions session on session.id = item.session_id
    where session.user_id = v_user_id
      and session.status = 'completed'
      and log.is_completed
      and item.exercise_slug_snapshot = v_goal.exercise_slug_snapshot
      and session.completed_at >= v_goal.start_date::timestamptz
      and (v_goal.target_date is null
        or session.completed_at < (v_goal.target_date + 1)::timestamptz);
  end if;

  v_current := coalesce(v_current, 0);
  if v_goal.target_value is not null then
    v_reached := case
      when v_goal.target_direction = 'lose' then v_current <= v_goal.target_value
      when v_goal.target_direction = 'gain' then v_current >= v_goal.target_value
      when v_goal.target_direction = 'maintain' then abs(v_current - v_goal.target_value) <= 2
      else v_current >= v_goal.target_value
    end;
  end if;

  return jsonb_build_object(
    'goal_id', v_goal.id,
    'goal_type', v_goal.goal_type,
    'status', v_goal.status,
    'target_value', v_goal.target_value,
    'target_unit', v_goal.target_unit,
    'current_value', v_current,
    'progress_ratio',
      case
        when v_goal.target_value is null or v_goal.target_value = 0 then null
        else least(1, greatest(0, v_current / v_goal.target_value))
      end,
    'reached', v_reached,
    'start_date', v_goal.start_date,
    'target_date', v_goal.target_date,
    'completed_at', v_goal.completed_at
  );
end;
$$;

revoke all on function public.get_goal_progress(uuid) from public, anon;
grant execute on function public.get_goal_progress(uuid) to authenticated;

create or replace function fitness_private.replace_session_exercise(
  p_session_exercise_id uuid,
  p_replacement_exercise_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_paused_at timestamptz;
  v_exercise_status text;
  v_current_exercise_id uuid;
  v_replacement_name text;
  v_replacement_snapshot jsonb;
  v_replacement_slug text;
  v_replacement_type text;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  select session.status, session.paused_at, item.status, item.exercise_id
    into v_status, v_paused_at, v_exercise_status, v_current_exercise_id
  from public.session_exercises item
  join public.workout_sessions session on session.id = item.session_id
  where item.id = p_session_exercise_id
    and session.user_id = auth.uid()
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
        or actual_duration_seconds is not null
        or actual_distance_meters is not null
        or rpe is not null
        or notes is not null
      )
  ) then
    raise exception using errcode = '22023', message = 'An exercise cannot be replaced after set data has been recorded.';
  end if;

  select exercise.name, fitness_private.exercise_snapshot(exercise.id),
         exercise.slug, exercise.performance_type
    into v_replacement_name, v_replacement_snapshot,
         v_replacement_slug, v_replacement_type
  from public.exercises exercise
  where exercise.id = p_replacement_exercise_id
    and exercise.is_active;
  if not found then
    raise exception using errcode = 'P0002', message = 'The replacement exercise is unavailable.';
  end if;

  update public.session_exercises
  set exercise_id = p_replacement_exercise_id,
      exercise_name_snapshot = v_replacement_name,
      exercise_details_snapshot = v_replacement_snapshot,
      exercise_slug_snapshot = v_replacement_slug,
      performance_type = v_replacement_type,
      status = 'pending'
  where id = p_session_exercise_id;

  update public.set_logs
  set actual_reps = null,
      actual_weight_kg = null,
      actual_duration_seconds = null,
      actual_distance_meters = null,
      is_completed = false,
      completed_at = null,
      rpe = null,
      notes = null
  where session_exercise_id = p_session_exercise_id;

  return p_session_exercise_id;
end;
$$;

revoke all on function fitness_private.replace_session_exercise(uuid, uuid)
  from public, anon, authenticated;
grant execute on function fitness_private.replace_session_exercise(uuid, uuid)
  to authenticated;

alter table public.set_logs
  drop constraint if exists set_logs_completion_check;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'set_logs_completion_check'
      and conrelid = 'public.set_logs'::regclass
  ) then
    alter table public.set_logs
      add constraint set_logs_completion_check
      check (is_completed = (completed_at is not null));
  end if;
end $$;

create or replace function fitness_private.enforce_set_performance_type()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_performance_type text;
begin
  select item.performance_type
    into v_performance_type
  from public.session_exercises item
  where item.id = new.session_exercise_id;

  if v_performance_type is null then
    return new;
  end if;

  if v_performance_type = 'weight_reps' then
    new.actual_duration_seconds := null;
    new.actual_distance_meters := null;
  elsif v_performance_type = 'bodyweight_reps' then
    new.actual_weight_kg := null;
    new.actual_duration_seconds := null;
    new.actual_distance_meters := null;
  elsif v_performance_type = 'timed' then
    new.actual_reps := null;
    new.actual_weight_kg := null;
    new.actual_distance_meters := null;
  elsif v_performance_type = 'distance' then
    new.actual_reps := null;
    new.actual_weight_kg := null;
    new.actual_duration_seconds := null;
  elsif v_performance_type = 'distance_timed' then
    new.actual_reps := null;
    new.actual_weight_kg := null;
  end if;

  if new.is_completed then
    if v_performance_type in ('weight_reps', 'bodyweight_reps')
      and new.actual_reps is null then
      raise exception using errcode = '22023', message = 'Enter repetitions before completing a set.';
    end if;
    if v_performance_type in ('timed', 'distance_timed')
      and new.actual_duration_seconds is null then
      raise exception using errcode = '22023', message = 'Enter duration before completing a timed set.';
    end if;
    if v_performance_type in ('distance', 'distance_timed')
      and new.actual_distance_meters is null then
      raise exception using errcode = '22023', message = 'Enter distance before completing a distance set.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function fitness_private.enforce_set_performance_type()
  from public, anon, authenticated;

drop trigger if exists set_logs_enforce_performance_type on public.set_logs;
create trigger set_logs_enforce_performance_type
  before insert or update on public.set_logs
  for each row execute function fitness_private.enforce_set_performance_type();
