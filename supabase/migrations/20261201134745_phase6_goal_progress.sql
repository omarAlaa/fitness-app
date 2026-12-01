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
  v_timezone text;
  v_start_at timestamptz;
  v_end_at timestamptz;
  v_local_today date;
  v_current numeric;
  v_baseline numeric;
  v_reached boolean := false;
  v_overdue boolean := false;
  v_has_current boolean := false;
  v_progress_ratio numeric;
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

  select profile.timezone into v_timezone
  from public.profiles profile
  where profile.id = v_user_id;
  if v_timezone is null or not exists (
    select 1 from pg_timezone_names where name = v_timezone
  ) then
    raise exception using errcode = '22023', message = 'Profile timezone is invalid.';
  end if;

  v_start_at := v_goal.start_date::timestamp at time zone v_timezone;
  v_end_at := case when v_goal.target_date is null then null
    else (v_goal.target_date + 1)::timestamp at time zone v_timezone end;
  v_local_today := (current_timestamp at time zone v_timezone)::date;

  if v_goal.goal_type = 'workout_count' then
    select count(*)::numeric into v_current
    from public.workout_sessions session
    where session.user_id = v_user_id
      and session.status = 'completed'
      and session.completed_at >= v_start_at
      and (v_end_at is null or session.completed_at < v_end_at);
    v_has_current := true;
  elsif v_goal.goal_type = 'weekly_training_days' then
    select coalesce(max(weekly.training_days), 0)::numeric into v_current
    from (
      select count(distinct (session.completed_at at time zone v_timezone)::date)::integer as training_days
      from public.workout_sessions session
      where session.user_id = v_user_id
        and session.status = 'completed'
        and session.completed_at >= v_start_at
        and (v_end_at is null or session.completed_at < v_end_at)
      group by date_trunc('week', session.completed_at at time zone v_timezone)
    ) weekly;
    v_has_current := true;
  elsif v_goal.goal_type in ('weight_target', 'body_measurement_target') then
    select case
      when measurement.unit = 'kg' then measurement.value
      when measurement.unit = 'lb' then measurement.value / 2.2046226218
      when measurement.unit = 'in' then measurement.value * 2.54
      else measurement.value
    end
    into v_current
    from public.body_measurements measurement
    where measurement.user_id = v_user_id
      and measurement.measurement_type = coalesce(
        v_goal.body_measurement_type,
        case when v_goal.goal_type = 'weight_target' then 'weight' end
      )
      and measurement.measured_at >= v_start_at
      and (v_end_at is null or measurement.measured_at < v_end_at)
    order by measurement.measured_at desc, measurement.id desc
    limit 1;
    v_has_current := found;

    if v_goal.goal_type in ('weight_target', 'body_measurement_target')
      and v_goal.target_direction in ('lose', 'gain') then
      select case
        when measurement.unit = 'kg' then measurement.value
        when measurement.unit = 'lb' then measurement.value / 2.2046226218
        when measurement.unit = 'in' then measurement.value * 2.54
        else measurement.value
      end
      into v_baseline
      from public.body_measurements measurement
      where measurement.user_id = v_user_id
        and measurement.measurement_type = coalesce(v_goal.body_measurement_type, 'weight')
        and measurement.measured_at < v_start_at
      order by measurement.measured_at desc, measurement.id desc
      limit 1;
    end if;
  elsif v_goal.goal_type = 'exercise_performance' then
    select case v_goal.target_unit
      when 'kg' then max(log.actual_weight_kg) filter (
        where item.performance_type = 'weight_reps' and log.actual_weight_kg > 0
      )
      when 'reps' then max(log.actual_reps) filter (
        where item.performance_type in ('weight_reps', 'bodyweight_reps')
          and log.actual_reps > 0
      )
      when 'e1rm_kg' then max(
        log.actual_weight_kg * (1 + log.actual_reps::numeric / 30)
      ) filter (
        where item.performance_type = 'weight_reps'
          and log.actual_weight_kg > 0
          and log.actual_reps between 1 and 10
      )
      when 'seconds' then max(log.actual_duration_seconds) filter (
        where item.performance_type in ('timed', 'distance_timed')
          and log.actual_duration_seconds > 0
      )
      when 'meters' then max(log.actual_distance_meters) filter (
        where item.performance_type in ('distance', 'distance_timed')
          and log.actual_distance_meters > 0
      )
      else null
    end
    into v_current
    from public.set_logs log
    join public.session_exercises item on item.id = log.session_exercise_id
    join public.workout_sessions session on session.id = item.session_id
    where session.user_id = v_user_id
      and session.status = 'completed'
      and log.is_completed
      and (
        (v_goal.exercise_identity_id is not null and item.exercise_identity_id = v_goal.exercise_identity_id)
        or (v_goal.exercise_identity_id is null
          and item.exercise_slug_snapshot = v_goal.exercise_slug_snapshot)
      )
      and session.completed_at >= v_start_at
      and (v_end_at is null or session.completed_at < v_end_at);
    v_has_current := v_current is not null;
  end if;

  if v_goal.target_value is not null and v_has_current then
    v_reached := case
      when v_goal.target_direction = 'lose' then v_current <= v_goal.target_value
      when v_goal.target_direction = 'gain' then v_current >= v_goal.target_value
      when v_goal.target_direction = 'maintain' then abs(v_current - v_goal.target_value) <= 2
      else v_current >= v_goal.target_value
    end;

    if v_goal.target_value > 0 then
      if v_goal.goal_type in ('weight_target', 'body_measurement_target')
        and v_goal.target_direction in ('lose', 'gain') then
        if v_baseline is not null and v_baseline <> v_goal.target_value then
          v_progress_ratio := case
            when v_goal.target_direction = 'lose' then
              (v_baseline - v_current) / (v_baseline - v_goal.target_value)
            else
              (v_current - v_baseline) / (v_goal.target_value - v_baseline)
          end;
          v_progress_ratio := least(1, greatest(0, v_progress_ratio));
        end if;
      elsif v_goal.target_direction = 'maintain' then
        v_progress_ratio := case when v_reached then 1 else null end;
      else
        v_progress_ratio := least(1, greatest(0, v_current / v_goal.target_value));
      end if;
    end if;
  end if;

  v_overdue := v_goal.status = 'active'
    and v_goal.target_date is not null
    and v_goal.target_date < v_local_today
    and not v_reached;

  return jsonb_build_object(
    'goal_id', v_goal.id,
    'goal_type', v_goal.goal_type,
    'status', v_goal.status,
    'target_value', v_goal.target_value,
    'target_unit', v_goal.target_unit,
    'current_value', case when v_has_current then v_current else null end,
    'progress_ratio', v_progress_ratio,
    'reached', v_reached,
    'overdue', v_overdue,
    'start_date', v_goal.start_date,
    'target_date', v_goal.target_date,
    'completed_at', v_goal.completed_at
  );
end;
$$;

