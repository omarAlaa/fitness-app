create or replace function fitness_private.correct_completed_workout_set(
  p_set_log_id uuid,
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
  v_user_id uuid := auth.uid();
  v_log public.set_logs%rowtype;
  v_session_status text;
  v_exercise_status text;
  v_performance_type text;
  v_notes text := nullif(btrim(p_notes), '');
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select item.status, session.status, item.performance_type
    into v_exercise_status, v_session_status, v_performance_type
  from public.session_exercises item
  join public.workout_sessions session on session.id = item.session_id
  where item.id = (
      select log.session_exercise_id
      from public.set_logs log
      where log.id = p_set_log_id
    )
    and session.user_id = v_user_id
  for update of item, session;
  if not found then
    raise exception using errcode = 'P0002', message = 'Set record not found.';
  end if;
  select log.* into v_log
  from public.set_logs log
  where log.id = p_set_log_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Set record not found.';
  end if;
  if v_session_status <> 'completed' then
    raise exception using errcode = '22023', message = 'Only completed workout sets can be corrected.';
  end if;
  if v_exercise_status = 'skipped' then
    raise exception using errcode = '22023', message = 'A skipped exercise cannot receive set corrections.';
  end if;
  if p_is_completed and v_performance_type in ('weight_reps', 'bodyweight_reps')
    and p_actual_reps is null then
    raise exception using errcode = '22023', message = 'Enter repetitions before completing a set.';
  end if;
  if p_is_completed and v_performance_type in ('timed', 'distance_timed')
    and p_actual_duration_seconds is null then
    raise exception using errcode = '22023', message = 'Enter duration before completing a timed set.';
  end if;
  if p_is_completed and v_performance_type in ('distance', 'distance_timed')
    and p_actual_distance_meters is null then
    raise exception using errcode = '22023', message = 'Enter distance before completing a distance set.';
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

  update public.set_logs log
  set actual_reps = p_actual_reps,
      actual_weight_kg = p_actual_weight_kg,
      actual_duration_seconds = p_actual_duration_seconds,
      actual_distance_meters = p_actual_distance_meters,
      is_completed = p_is_completed,
      completed_at = case
        when p_is_completed then coalesce(log.completed_at, (
          select session.completed_at
          from public.session_exercises item
          join public.workout_sessions session on session.id = item.session_id
          where item.id = log.session_exercise_id
        ))
        else null
      end,
      rpe = p_rpe,
      notes = v_notes
  where log.id = p_set_log_id
  returning log.* into v_log;

  update public.session_exercises item
  set status = case
    when exists (
      select 1 from public.set_logs log
      where log.session_exercise_id = item.id and log.is_completed
    ) then 'completed'
    when exists (
      select 1 from public.set_logs log
      where log.session_exercise_id = item.id
        and (log.actual_reps is not null or log.actual_weight_kg is not null
          or log.actual_duration_seconds is not null or log.actual_distance_meters is not null
          or log.rpe is not null or log.notes is not null)
    ) then 'in_progress'
    else 'pending'
  end
  where item.id = v_log.session_exercise_id;

  return p_set_log_id;
end;
$$;

create or replace function fitness_private.clear_completed_workout_set(p_set_log_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_status text;
  v_exercise_status text;
  v_session_exercise_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select item.id, session.status, item.status
    into v_session_exercise_id, v_session_status, v_exercise_status
  from public.session_exercises item
  join public.workout_sessions session on session.id = item.session_id
  where item.id = (
      select log.session_exercise_id
      from public.set_logs log
      where log.id = p_set_log_id
    )
    and session.user_id = v_user_id
  for update of item, session;
  if not found then
    raise exception using errcode = 'P0002', message = 'Set record not found.';
  end if;
  perform 1
  from public.set_logs log
  where log.id = p_set_log_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Set record not found.';
  end if;
  if v_session_status <> 'completed' then
    raise exception using errcode = '22023', message = 'Only completed workout sets can be cleared.';
  end if;
  if v_exercise_status = 'skipped' then
    raise exception using errcode = '22023', message = 'A skipped exercise cannot receive set corrections.';
  end if;

  update public.set_logs
  set actual_reps = null,
      actual_weight_kg = null,
      actual_duration_seconds = null,
      actual_distance_meters = null,
      is_completed = false,
      completed_at = null,
      rpe = null,
      notes = null
  where id = p_set_log_id;

  update public.session_exercises item
  set status = case
    when exists (
      select 1 from public.set_logs log
      where log.session_exercise_id = item.id and log.is_completed
    ) then 'completed'
    when exists (
      select 1 from public.set_logs log
      where log.session_exercise_id = item.id
        and (log.actual_reps is not null or log.actual_weight_kg is not null
          or log.actual_duration_seconds is not null or log.actual_distance_meters is not null
          or log.rpe is not null or log.notes is not null)
    ) then 'in_progress'
    else 'pending'
  end
  where item.id = v_session_exercise_id;
end;
$$;

