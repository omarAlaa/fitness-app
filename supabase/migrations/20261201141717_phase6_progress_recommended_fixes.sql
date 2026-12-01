-- Keep Phase 6 goal creation and completion behind validated owner-scoped RPCs.
-- Legacy onboarding goals remain writable through their limited untyped columns.
revoke insert, update on table public.fitness_goals from authenticated;
revoke insert (
  user_id, goal_key, title, target_value, target_unit, start_date, target_date,
  status, goal_type, exercise_id, exercise_identity_id, exercise_slug_snapshot,
  body_measurement_type, target_direction, completed_at
) on table public.fitness_goals from authenticated;
revoke update (
  title, target_value, target_unit, start_date, target_date, status,
  goal_type, exercise_id, exercise_slug_snapshot, body_measurement_type,
  target_direction, completed_at
) on table public.fitness_goals from authenticated;
grant insert (
  user_id, goal_key, title, target_value, target_unit, start_date, target_date
) on table public.fitness_goals to authenticated;
grant update (
  title, target_value, target_unit, start_date, target_date
) on table public.fitness_goals to authenticated;

create or replace function public.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.timezone is null or not exists (
    select 1
    from pg_catalog.pg_timezone_names timezone
    where timezone.name = new.timezone
  ) then
    raise exception using errcode = '22023', message = 'Invalid timezone.';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_profile_timezone() from public, anon, authenticated;
drop trigger if exists profiles_validate_timezone on public.profiles;
create trigger profiles_validate_timezone
  before insert or update of timezone on public.profiles
  for each row execute function public.validate_profile_timezone();

create or replace function fitness_private.create_progress_goal_impl(
  p_goal_type text,
  p_title text,
  p_target_value numeric,
  p_target_unit text,
  p_start_date date,
  p_target_date date,
  p_exercise_id uuid,
  p_exercise_slug_snapshot text,
  p_body_measurement_type text,
  p_target_direction text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal_id uuid;
  v_exercise_id uuid;
  v_exercise_identity_id uuid;
  v_slug text := nullif(btrim(p_exercise_slug_snapshot), '');
  v_performance_type text;
  v_expected_unit text;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_goal_type is null or p_goal_type not in (
    'weight_target', 'workout_count', 'weekly_training_days',
    'exercise_performance', 'body_measurement_target'
  ) then
    raise exception using errcode = '22023', message = 'Invalid goal type.';
  end if;
  if (p_target_value is null) <> (p_target_unit is null) then
    raise exception using errcode = '22023', message = 'A target value and unit must both be set or both be empty.';
  end if;
  if p_goal_type = 'weight_target'
    and (p_body_measurement_type is distinct from 'weight'
      or p_target_direction is null
      or p_target_direction not in ('lose', 'gain', 'maintain')
      or p_target_unit is distinct from 'kg') then
    raise exception using errcode = '22023',
      message = 'Weight goals require kilograms, weight measurements, and a target direction.';
  end if;
  if p_goal_type not in ('weight_target', 'body_measurement_target')
    and p_target_direction is not null then
    raise exception using errcode = '22023', message = 'Target direction is valid only for measurement goals.';
  end if;
  if p_goal_type not in ('weight_target', 'body_measurement_target')
    and p_body_measurement_type is not null then
    raise exception using errcode = '22023', message = 'Measurement type is valid only for measurement goals.';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Goal title must be 1 to 100 characters.';
  end if;
  if p_start_date is null then
    raise exception using errcode = '22023', message = 'Goal start date is required.';
  end if;
  if p_target_value is not null and p_target_value <= 0 then
    raise exception using errcode = '22023', message = 'Target value must be positive.';
  end if;
  if p_target_date is not null and p_target_date < p_start_date then
    raise exception using errcode = '22023', message = 'Target date cannot precede start date.';
  end if;

  if p_goal_type = 'exercise_performance' then
    if p_exercise_id is not null then
      select exercise.slug, exercise.performance_type
        into v_slug, v_performance_type
      from public.exercises exercise
      where exercise.id = p_exercise_id;
      v_exercise_id := p_exercise_id;
      v_exercise_identity_id := p_exercise_id;
    elsif v_slug is not null then
      select exercise.id, exercise.performance_type
        into v_exercise_id, v_performance_type
      from public.exercises exercise
      where exercise.slug = v_slug;
      if not found then
        select item.performance_type, item.exercise_identity_id
          into v_performance_type, v_exercise_identity_id
        from public.session_exercises item
        join public.workout_sessions session on session.id = item.session_id
        where session.user_id = v_user_id
          and item.exercise_slug_snapshot = v_slug
        order by session.completed_at desc nulls last, item.id desc
        limit 1;
      else
        v_exercise_identity_id := v_exercise_id;
      end if;
    end if;
    if v_performance_type is null then
      raise exception using errcode = 'P0002', message = 'Exercise not found in the catalog or workout history.';
    end if;
    if not (
      (v_performance_type = 'weight_reps' and p_target_unit in ('kg', 'reps', 'e1rm_kg'))
      or (v_performance_type = 'bodyweight_reps' and p_target_unit = 'reps')
      or (v_performance_type = 'timed' and p_target_unit = 'seconds')
      or (v_performance_type = 'distance' and p_target_unit = 'meters')
      or (v_performance_type = 'distance_timed' and p_target_unit in ('seconds', 'meters'))
    ) then
      raise exception using errcode = '22023', message = 'The target metric is incompatible with this exercise.';
    end if;
  elsif p_goal_type = 'body_measurement_target' then
    if p_body_measurement_type is null
      or p_body_measurement_type not in ('height', 'weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs')
      or p_target_direction is null
      or p_target_direction not in ('lose', 'gain', 'maintain') then
      raise exception using errcode = '22023', message = 'Choose a body measurement type and target direction.';
    end if;
    v_expected_unit := case
      when p_body_measurement_type = 'weight' then 'kg'
      when p_body_measurement_type = 'body_fat' then '%'
      else 'cm'
    end;
    if p_target_unit is distinct from v_expected_unit then
      raise exception using errcode = '22023', message = 'Use the canonical unit for this measurement target.';
    end if;
  end if;

  insert into public.fitness_goals (
    user_id, goal_type, title, target_value, target_unit,
    start_date, target_date, exercise_id, exercise_slug_snapshot,
    exercise_identity_id, body_measurement_type, target_direction, status
  ) values (
    v_user_id, p_goal_type, btrim(p_title), p_target_value, p_target_unit,
    p_start_date, p_target_date, coalesce(p_exercise_id, v_exercise_id), v_slug,
    v_exercise_identity_id, p_body_measurement_type, p_target_direction, 'active'
  )
  returning id into v_goal_id;

  return v_goal_id;
end;
$$;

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
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.create_progress_goal_impl(
    p_goal_type, p_title, p_target_value, p_target_unit, p_start_date, p_target_date,
    p_exercise_id, p_exercise_slug_snapshot, p_body_measurement_type, p_target_direction
  );
$$;

create or replace function fitness_private.update_progress_goal_impl(
  p_goal_id uuid,
  p_title text,
  p_target_value numeric,
  p_target_unit text,
  p_start_date date,
  p_target_date date,
  p_status text,
  p_target_direction text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal public.fitness_goals%rowtype;
  v_reached boolean;
  v_performance_type text;
  v_expected_unit text;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_status is null or p_status not in ('active', 'completed', 'paused', 'archived') then
    raise exception using errcode = '22023', message = 'Invalid goal status.';
  end if;
  if p_target_direction is not null and p_target_direction not in ('lose', 'gain', 'maintain') then
    raise exception using errcode = '22023', message = 'Invalid target direction.';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Goal title must be 1 to 100 characters.';
  end if;
  if p_start_date is null then
    raise exception using errcode = '22023', message = 'Goal start date is required.';
  end if;
  if (p_target_value is null) <> (p_target_unit is null) then
    raise exception using errcode = '22023', message = 'A target value and unit must both be set or both be empty.';
  end if;
  if p_target_value is not null and p_target_value <= 0 then
    raise exception using errcode = '22023', message = 'Target value must be positive.';
  end if;

  select * into v_goal
  from public.fitness_goals
  where id = p_goal_id and user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Goal not found.';
  end if;
  if p_target_date is not null and p_target_date < p_start_date then
    raise exception using errcode = '22023', message = 'Target date cannot precede start date.';
  end if;
  if v_goal.goal_type = 'weight_target'
    and (p_target_unit is distinct from 'kg'
      or p_target_direction is null
      or p_target_direction not in ('lose', 'gain', 'maintain')) then
    raise exception using errcode = '22023', message = 'Weight goals require kilograms and a target direction.';
  end if;
  if v_goal.goal_type = 'body_measurement_target' then
    v_expected_unit := case
      when v_goal.body_measurement_type = 'weight' then 'kg'
      when v_goal.body_measurement_type = 'body_fat' then '%'
      else 'cm'
    end;
    if p_target_unit is distinct from v_expected_unit
      or p_target_direction is null
      or p_target_direction not in ('lose', 'gain', 'maintain') then
      raise exception using errcode = '22023',
        message = 'Use the canonical unit and a target direction for this measurement target.';
    end if;
  end if;
  if v_goal.goal_type not in ('weight_target', 'body_measurement_target')
    and p_target_direction is not null then
    raise exception using errcode = '22023', message = 'Target direction is valid only for measurement goals.';
  end if;
  if v_goal.goal_type = 'exercise_performance' then
    if v_goal.exercise_id is not null then
      select exercise.performance_type into v_performance_type
      from public.exercises exercise
      where exercise.id = v_goal.exercise_id;
    end if;
    if v_performance_type is null and v_goal.exercise_identity_id is not null then
      select item.performance_type into v_performance_type
      from public.session_exercises item
      join public.workout_sessions session on session.id = item.session_id
      where session.user_id = v_user_id
        and item.exercise_identity_id = v_goal.exercise_identity_id
      order by session.completed_at desc nulls last, item.id desc
      limit 1;
    end if;
    if v_performance_type is null and v_goal.exercise_slug_snapshot is not null then
      select exercise.performance_type into v_performance_type
      from public.exercises exercise
      where exercise.slug = v_goal.exercise_slug_snapshot;
      if not found then
        select item.performance_type into v_performance_type
        from public.session_exercises item
        join public.workout_sessions session on session.id = item.session_id
        where session.user_id = v_user_id
          and item.exercise_slug_snapshot = v_goal.exercise_slug_snapshot
        order by session.completed_at desc nulls last, item.id desc
        limit 1;
      end if;
    end if;
    if v_performance_type is not null and not (
      (v_performance_type = 'weight_reps' and p_target_unit in ('kg', 'reps', 'e1rm_kg'))
      or (v_performance_type = 'bodyweight_reps' and p_target_unit = 'reps')
      or (v_performance_type = 'timed' and p_target_unit = 'seconds')
      or (v_performance_type = 'distance' and p_target_unit = 'meters')
      or (v_performance_type = 'distance_timed' and p_target_unit in ('seconds', 'meters'))
    ) then
      raise exception using errcode = '22023', message = 'The target metric is incompatible with this exercise.';
    end if;
  end if;

  update public.fitness_goals
  set title = btrim(p_title),
      target_value = p_target_value,
      target_unit = p_target_unit,
      start_date = p_start_date,
      target_date = p_target_date,
      target_direction = p_target_direction
  where id = p_goal_id and user_id = v_user_id;

  if p_status = 'completed' then
    v_reached := coalesce((public.get_goal_progress(p_goal_id)->>'reached')::boolean, false);
    if not v_reached then
      raise exception using errcode = '22023', message = 'A goal can be completed only after its target is reached.';
    end if;
  end if;

  update public.fitness_goals
  set status = p_status,
      completed_at = case
        when p_status = 'completed' then coalesce(completed_at, clock_timestamp())
        else null
      end
  where id = p_goal_id and user_id = v_user_id;

  return p_goal_id;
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
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.update_progress_goal_impl(
    p_goal_id, p_title, p_target_value, p_target_unit,
    p_start_date, p_target_date, p_status, p_target_direction
  );
$$;

revoke all on function fitness_private.create_progress_goal_impl(text, text, numeric, text, date, date, uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function fitness_private.update_progress_goal_impl(uuid, text, numeric, text, date, date, text, text)
  from public, anon, authenticated;
grant usage on schema fitness_private to authenticated;
grant execute on function fitness_private.create_progress_goal_impl(text, text, numeric, text, date, date, uuid, text, text, text)
  to authenticated;
grant execute on function fitness_private.update_progress_goal_impl(uuid, text, numeric, text, date, date, text, text)
  to authenticated;
revoke all on function public.create_progress_goal(text, text, numeric, text, date, date, uuid, text, text, text)
  from public, anon;
revoke all on function public.update_progress_goal(uuid, text, numeric, text, date, date, text, text)
  from public, anon;
grant execute on function public.create_progress_goal(text, text, numeric, text, date, date, uuid, text, text, text)
  to authenticated;
grant execute on function public.update_progress_goal(uuid, text, numeric, text, date, date, text, text)
  to authenticated;

create or replace function public.get_goals_progress()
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
    select coalesce(jsonb_agg(public.get_goal_progress(goal.id)
      order by goal.created_at desc, goal.id desc), '[]'::jsonb)
    from public.fitness_goals goal
    where goal.user_id = v_user_id and goal.goal_type is not null
  );
end;
$$;

revoke all on function public.get_goals_progress() from public, anon;
grant execute on function public.get_goals_progress() to authenticated;

-- Return zero-filled buckets, with a fixed maximum so all-time charts stay bounded.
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
  v_earliest_completed_at timestamptz;
  v_from timestamptz;
  v_to timestamptz := coalesce(p_to, now());
  v_scan_from timestamptz;
  v_period_interval interval;
  v_start_period timestamp;
  v_end_period timestamp;
  v_max_periods integer := 52;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_period is null or p_period not in ('week', 'month') then
    raise exception using errcode = '22023', message = 'Period must be week or month.';
  end if;
  if not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception using errcode = '22023', message = 'Invalid timezone.';
  end if;
  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception using errcode = '22023', message = 'The activity range must end after it starts.';
  end if;

  v_period_interval := case when p_period = 'week' then interval '1 week' else interval '1 month' end;
  if p_from is null then
    select min(session.completed_at) into v_earliest_completed_at
    from public.workout_sessions session
    where session.user_id = v_user_id and session.status = 'completed';
  end if;

  v_from := coalesce(p_from, v_earliest_completed_at);
  if v_from is null then
    return '[]'::jsonb;
  end if;
  if v_to <= v_from then
    return '[]'::jsonb;
  end if;

  v_start_period := date_trunc(p_period, v_from at time zone p_timezone)::timestamp;
  v_end_period := date_trunc(
    p_period,
    (v_to - interval '1 microsecond') at time zone p_timezone
  )::timestamp;
  if v_end_period < v_start_period then
    return '[]'::jsonb;
  end if;

  v_start_period := greatest(
    v_start_period,
    v_end_period - ((v_max_periods - 1) * v_period_interval)
  );
  v_scan_from := greatest(v_from, v_start_period at time zone p_timezone);

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'period_start', bucket.period_start,
      'workout_count', coalesce(periods.workout_count, 0),
      'duration_seconds', coalesce(periods.duration_seconds, 0),
      'training_days', coalesce(periods.training_days, 0)
    ) order by bucket.period_start), '[]'::jsonb)
    from generate_series(v_start_period, v_end_period, v_period_interval)
      as bucket(period_start)
    left join (
      select
        date_trunc(p_period, session.completed_at at time zone p_timezone)::timestamp as period_start,
        count(*)::integer as workout_count,
        coalesce(sum(session.duration_seconds), 0)::integer as duration_seconds,
        count(distinct ((session.completed_at at time zone p_timezone)::date))::integer as training_days
      from public.workout_sessions session
      where session.user_id = v_user_id
        and session.status = 'completed'
        and session.completed_at >= v_scan_from
        and session.completed_at < v_to
      group by 1
    ) periods on periods.period_start = bucket.period_start
  );
end;
$$;

revoke all on function public.get_activity_by_period(text, text, timestamptz, timestamptz)
  from public, anon;
grant execute on function public.get_activity_by_period(text, text, timestamptz, timestamptz)
  to authenticated;