alter table public.workout_day_exercises
  drop constraint workout_day_exercises_rep_range_check,
  add constraint workout_day_exercises_rep_range_check check (
    (target_reps_min is null and target_reps_max is null)
    or (
      target_reps_min is not null
      and target_reps_max is not null
      and target_reps_min between 1 and 1000
      and target_reps_max between 1 and 1000
      and target_reps_min <= target_reps_max
      and (
        target_reps is null
        or target_reps between target_reps_min and target_reps_max
      )
    )
  );

alter table public.session_exercises
  drop constraint session_exercises_rep_range_check,
  add constraint session_exercises_rep_range_check check (
    (target_reps_min is null and target_reps_max is null)
    or (
      target_reps_min is not null
      and target_reps_max is not null
      and target_reps_min between 1 and 1000
      and target_reps_max between 1 and 1000
      and target_reps_min <= target_reps_max
      and (target_reps is null or target_reps between target_reps_min and target_reps_max)
    )
  );

alter table public.workout_sessions
  drop constraint workout_sessions_rest_timer_check,
  add constraint workout_sessions_rest_timer_check check (
    (rest_started_at is null
      and rest_duration_seconds is null
      and rest_paused_remaining_seconds is null)
    or (rest_started_at is not null
      and rest_duration_seconds is not null
      and rest_duration_seconds between 0 and 3600
      and rest_paused_remaining_seconds is null)
    or (rest_started_at is null
      and rest_duration_seconds is null
      and rest_paused_remaining_seconds is not null
      and rest_paused_remaining_seconds between 0 and 3600)
  );

create or replace function fitness_private.start_rest_timer(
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
  if p_duration_seconds is null or p_duration_seconds not between 0 and 3600 then
    raise exception using errcode = '22023', message = 'Rest duration must be between 0 and 3600 seconds.';
  end if;

  update public.workout_sessions
  set rest_started_at = clock_timestamp(),
      rest_duration_seconds = p_duration_seconds,
      rest_paused_remaining_seconds = null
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

drop index if exists public.set_logs_exercise_order_idx;