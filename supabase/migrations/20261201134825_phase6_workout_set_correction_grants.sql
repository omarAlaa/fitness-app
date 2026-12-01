create or replace function public.correct_completed_workout_set(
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
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.correct_completed_workout_set(
    $1, $2, $3, $4, $5, $6, $7, $8
  );
$$;

create or replace function public.clear_completed_workout_set(p_set_log_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select fitness_private.clear_completed_workout_set($1);
$$;

revoke all on function fitness_private.correct_completed_workout_set(
  uuid, smallint, numeric, integer, numeric, numeric, text, boolean
) from public, anon, authenticated;
revoke all on function fitness_private.clear_completed_workout_set(uuid)
  from public, anon, authenticated;
grant execute on function fitness_private.correct_completed_workout_set(
  uuid, smallint, numeric, integer, numeric, numeric, text, boolean
) to authenticated;
grant execute on function fitness_private.clear_completed_workout_set(uuid)
  to authenticated;

revoke all on function public.correct_completed_workout_set(
  uuid, smallint, numeric, integer, numeric, numeric, text, boolean
) from public, anon;
revoke all on function public.clear_completed_workout_set(uuid) from public, anon;
revoke all on function public.get_goals_progress() from public, anon;
grant execute on function public.correct_completed_workout_set(
  uuid, smallint, numeric, integer, numeric, numeric, text, boolean
) to authenticated;
grant execute on function public.clear_completed_workout_set(uuid) to authenticated;
grant execute on function public.get_goals_progress() to authenticated;