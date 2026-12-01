grant insert (exercise_identity_id)
  on table public.fitness_goals to authenticated;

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
  v_reached boolean;
  v_performance_type text;
  v_expected_unit text;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_status is null or p_status not in ('active', 'completed', 'paused', 'archived') then
    raise exception using errcode = '22023', message = 'Invalid goal status.';
  end if;
  if p_target_direction is not null
    and p_target_direction not in ('lose', 'gain', 'maintain') then
    raise exception using errcode = '22023', message = 'Invalid target direction.';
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
      where session.user_id = auth.uid()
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
        where session.user_id = auth.uid()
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
      status = p_status,
      target_direction = p_target_direction,
      completed_at = case when p_status = 'completed' then coalesce(completed_at, clock_timestamp()) else null end
  where id = p_goal_id and user_id = auth.uid();

  if p_status = 'completed' then
    v_reached := coalesce((public.get_goal_progress(p_goal_id)->>'reached')::boolean, false);
    if not v_reached then
      raise exception using errcode = '22023', message = 'A goal can be completed only after its target is reached.';
    end if;
  end if;

  return p_goal_id;
end;
$$;
