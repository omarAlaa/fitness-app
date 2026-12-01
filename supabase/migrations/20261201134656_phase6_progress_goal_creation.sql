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
    v_exercise_identity_id,
    p_body_measurement_type, p_target_direction, 'active'
  )
  returning id into v_goal_id;

  return v_goal_id;
end;
$$;

