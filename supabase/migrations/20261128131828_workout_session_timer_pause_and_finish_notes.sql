alter table public.workout_sessions
  add column rest_paused_remaining_seconds smallint;

alter table public.workout_sessions
  drop constraint workout_sessions_rest_timer_check,
  add constraint workout_sessions_rest_timer_check check (
    (rest_started_at is null
      and rest_duration_seconds is null
      and rest_paused_remaining_seconds is null)
    or (rest_started_at is not null
      and rest_duration_seconds between 0 and 3600
      and rest_paused_remaining_seconds is null)
    or (rest_started_at is null
      and rest_duration_seconds is null
      and rest_paused_remaining_seconds between 0 and 3600)
  );

create or replace function fitness_private.pause_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz;
  v_rest_remaining smallint;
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
    v_now := clock_timestamp();
    v_rest_remaining := case
      when v_session.rest_started_at is not null then greatest(
        0,
        v_session.rest_duration_seconds
          - floor(extract(epoch from (v_now - v_session.rest_started_at)))::integer
      )::smallint
      else v_session.rest_paused_remaining_seconds
    end;

    update public.workout_sessions
    set paused_at = v_now,
        rest_started_at = null,
        rest_duration_seconds = null,
        rest_paused_remaining_seconds = v_rest_remaining
    where id = p_session_id;
  end if;

  return p_session_id;
end;
$$;

create or replace function fitness_private.resume_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz;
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
    v_now := clock_timestamp();
    update public.workout_sessions
    set paused_duration_seconds = paused_duration_seconds
          + greatest(0, floor(extract(epoch from (v_now - paused_at)))::integer),
        paused_at = null,
        rest_started_at = case
          when rest_paused_remaining_seconds is null then null
          else v_now
        end,
        rest_duration_seconds = rest_paused_remaining_seconds,
        rest_paused_remaining_seconds = null
    where id = p_session_id;
  end if;

  return p_session_id;
end;
$$;

create or replace function fitness_private.finish_workout_session_with_notes(
  p_session_id uuid,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz;
  v_paused_seconds integer;
  v_notes text := nullif(btrim(p_notes), '');
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception using errcode = '22023', message = 'Workout notes cannot exceed 2000 characters.';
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

  v_now := clock_timestamp();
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
      notes = case when p_notes is null then notes else v_notes end,
      rest_started_at = null,
      rest_duration_seconds = null,
      rest_paused_remaining_seconds = null
  where id = p_session_id;

  return p_session_id;
end;
$$;

create or replace function fitness_private.finish_workout_session(p_session_id uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select fitness_private.finish_workout_session_with_notes($1, null);
$$;

create or replace function fitness_private.cancel_workout_session(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz;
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

  v_now := clock_timestamp();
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
      rest_duration_seconds = null,
      rest_paused_remaining_seconds = null
  where id = p_session_id;

  return p_session_id;
end;
$$;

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
  if p_duration_seconds not between 0 and 3600 then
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

create function fitness_private.pause_rest_timer(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.workout_sessions%rowtype;
  v_now timestamptz;
  v_remaining smallint;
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
  if v_session.status <> 'in_progress' or v_session.paused_at is not null then
    raise exception using errcode = '22023', message = 'The workout must be active to pause its rest timer.';
  end if;
  if v_session.rest_paused_remaining_seconds is not null then
    return p_session_id;
  end if;
  if v_session.rest_started_at is null or v_session.rest_duration_seconds is null then
    raise exception using errcode = '22023', message = 'There is no running rest timer to pause.';
  end if;

  v_now := clock_timestamp();
  v_remaining := greatest(
    0,
    v_session.rest_duration_seconds
      - floor(extract(epoch from (v_now - v_session.rest_started_at)))::integer
  )::smallint;

  update public.workout_sessions
  set rest_started_at = null,
      rest_duration_seconds = null,
      rest_paused_remaining_seconds = v_remaining
  where id = p_session_id;

  return p_session_id;
end;
$$;

create function fitness_private.resume_rest_timer(p_session_id uuid)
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
  if v_session.status <> 'in_progress' or v_session.paused_at is not null then
    raise exception using errcode = '22023', message = 'The workout must be active to resume its rest timer.';
  end if;
  if v_session.rest_started_at is not null then
    return p_session_id;
  end if;
  if v_session.rest_paused_remaining_seconds is null then
    raise exception using errcode = '22023', message = 'There is no paused rest timer to resume.';
  end if;

  update public.workout_sessions
  set rest_started_at = clock_timestamp(),
      rest_duration_seconds = rest_paused_remaining_seconds,
      rest_paused_remaining_seconds = null
  where id = p_session_id;

  return p_session_id;
end;
$$;

create or replace function fitness_private.stop_rest_timer(p_session_id uuid)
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
      rest_duration_seconds = null,
      rest_paused_remaining_seconds = null
  where id = p_session_id
    and user_id = auth.uid()
    and status = 'in_progress';
  if not found then
    raise exception using errcode = 'P0002', message = 'An active workout session was not found.';
  end if;
  return p_session_id;
end;
$$;

revoke all on function fitness_private.finish_workout_session_with_notes(uuid, text),
  fitness_private.pause_rest_timer(uuid),
  fitness_private.resume_rest_timer(uuid)
  from public, anon, authenticated;
grant execute on function fitness_private.finish_workout_session_with_notes(uuid, text),
  fitness_private.pause_rest_timer(uuid),
  fitness_private.resume_rest_timer(uuid)
  to authenticated;

create function public.finish_workout_session_with_notes(
  p_session_id uuid,
  p_notes text
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.finish_workout_session_with_notes($1, $2);
$$;

create function public.pause_rest_timer(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.pause_rest_timer($1);
$$;

create function public.resume_rest_timer(p_session_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.resume_rest_timer($1);
$$;

revoke all on function public.finish_workout_session_with_notes(uuid, text),
  public.pause_rest_timer(uuid),
  public.resume_rest_timer(uuid)
  from public, anon;
grant execute on function public.finish_workout_session_with_notes(uuid, text),
  public.pause_rest_timer(uuid),
  public.resume_rest_timer(uuid)
  to authenticated;