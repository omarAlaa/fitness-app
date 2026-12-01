alter table public.session_exercises
  add column if not exists exercise_identity_id uuid;
alter table public.fitness_goals
  add column if not exists exercise_identity_id uuid;

update public.session_exercises
set exercise_identity_id = exercise_id
where exercise_identity_id is null and exercise_id is not null;
update public.fitness_goals
set exercise_identity_id = exercise_id
where exercise_identity_id is null and exercise_id is not null;

create or replace function fitness_private.preserve_exercise_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.exercise_id is not null then
    new.exercise_identity_id := new.exercise_id;
  end if;
  return new;
end;
$$;

drop trigger if exists session_exercises_preserve_identity on public.session_exercises;
create trigger session_exercises_preserve_identity
before insert or update of exercise_id on public.session_exercises
for each row execute function fitness_private.preserve_exercise_identity();

drop trigger if exists fitness_goals_preserve_identity on public.fitness_goals;
create trigger fitness_goals_preserve_identity
before insert or update of exercise_id on public.fitness_goals
for each row execute function fitness_private.preserve_exercise_identity();
revoke all on function fitness_private.preserve_exercise_identity() from public, anon, authenticated;

create index if not exists session_exercises_identity_session_idx
  on public.session_exercises (exercise_identity_id, session_id, id)
  where exercise_identity_id is not null;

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
  v_exercise_id uuid;
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  select exercise.id into v_exercise_id
  from public.exercises exercise
  where exercise.slug = p_exercise_slug;
  if v_exercise_id is null then
    select item.exercise_identity_id into v_exercise_id
    from public.session_exercises item
    join public.workout_sessions session on session.id = item.session_id
    where session.user_id = v_user_id
      and item.exercise_slug_snapshot = p_exercise_slug
      and item.exercise_identity_id is not null
    order by session.completed_at desc, item.id desc
    limit 1;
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
        and (
          (v_exercise_id is not null and item.exercise_identity_id = v_exercise_id)
          or (v_exercise_id is null and item.exercise_slug_snapshot = p_exercise_slug)
        )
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
  v_exercise_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_exercise_slug is not null then
    select exercise.id into v_exercise_id
    from public.exercises exercise
    where exercise.slug = p_exercise_slug;
    if v_exercise_id is null then
      select item.exercise_identity_id into v_exercise_id
      from public.session_exercises item
      join public.workout_sessions session on session.id = item.session_id
      where session.user_id = v_user_id
        and item.exercise_slug_snapshot = p_exercise_slug
        and item.exercise_identity_id is not null
      order by session.completed_at desc, item.id desc
      limit 1;
    end if;
  end if;

  return (
    select coalesce(jsonb_agg(record_row order by exercise_slug, performance_type), '[]'::jsonb)
    from (
      select
        coalesce(max(exercise.slug), min(item.exercise_slug_snapshot)) as exercise_slug,
        (array_agg(
          item.exercise_name_snapshot
          order by session.completed_at desc, log.completed_at desc, log.id desc
        ))[1] as exercise_name,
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
            and log.actual_duration_seconds > 0
        ) as longest_duration_seconds,
        max(log.actual_distance_meters) filter (
          where item.performance_type in ('distance', 'distance_timed')
            and log.actual_distance_meters > 0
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
      left join public.exercises exercise on exercise.id = item.exercise_id
      where session.user_id = v_user_id
        and session.status = 'completed'
        and log.is_completed
        and (
          p_exercise_slug is null
          or (v_exercise_id is not null and item.exercise_identity_id = v_exercise_id)
          or (v_exercise_id is null and item.exercise_slug_snapshot = p_exercise_slug)
        )
      group by coalesce(item.exercise_identity_id::text, item.exercise_id::text, item.exercise_slug_snapshot),
        item.performance_type
    ) record_row
  );
end;
$$;

