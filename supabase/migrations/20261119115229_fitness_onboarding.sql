-- Phase 2.4: resumable fitness onboarding.
-- All application data remains owner-scoped under the existing Auth user id.

alter table public.profiles
  add column onboarding_completed_at timestamptz;

alter table public.fitness_goals
  add column goal_key text,
  add constraint fitness_goals_goal_key_check check (
    goal_key is null or goal_key in (
      'build_muscle', 'lose_weight', 'improve_endurance', 'get_stronger', 'stay_active'
    )
  );

create unique index fitness_goals_user_goal_key_unique_idx
  on public.fitness_goals (user_id, goal_key)
  where goal_key is not null;

create table public.training_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  experience_level text not null,
  training_days_per_week smallint not null,
  preferred_workout_duration_minutes smallint not null,
  training_location text not null,
  available_equipment text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint training_preferences_experience_level_check
    check (experience_level in ('beginner', 'intermediate', 'advanced')),
  constraint training_preferences_days_check
    check (training_days_per_week between 1 and 7),
  constraint training_preferences_duration_check
    check (preferred_workout_duration_minutes in (15, 30, 45, 60, 90)),
  constraint training_preferences_location_check
    check (training_location in ('home', 'gym')),
  constraint training_preferences_equipment_check
    check (available_equipment <@ array[
      'bodyweight', 'dumbbells', 'resistance_bands', 'barbell', 'bench',
      'kettlebells', 'machines', 'cardio_equipment'
    ]::text[])
);

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measurement_type text not null,
  value numeric(7, 2) not null,
  unit text not null,
  measured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint body_measurements_type_check
    check (measurement_type in ('height', 'weight')),
  constraint body_measurements_value_check check (
    (measurement_type = 'height' and value between 60 and 250 and unit = 'cm')
    or (measurement_type = 'weight' and value between 20 and 500 and unit = 'kg')
  )
);

create index body_measurements_user_measured_at_idx
  on public.body_measurements (user_id, measured_at desc);

create table public.onboarding_drafts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_step text not null default 'welcome',
  draft_version smallint not null default 1,
  selected_goal_keys text[] not null default '{}',
  experience_level text,
  training_days_per_week smallint,
  preferred_workout_duration_minutes smallint,
  training_location text,
  available_equipment text[] not null default '{}',
  height_cm numeric(7, 2),
  current_weight_kg numeric(7, 2),
  target_weight_kg numeric(7, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint onboarding_drafts_step_check
    check (current_step in ('welcome', 'goals', 'experience', 'preferences', 'measurements', 'review')),
  constraint onboarding_drafts_version_check check (draft_version > 0),
  constraint onboarding_drafts_goals_check check (
    selected_goal_keys <@ array[
      'build_muscle', 'lose_weight', 'improve_endurance', 'get_stronger', 'stay_active'
    ]::text[]
  ),
  constraint onboarding_drafts_experience_check check (
    experience_level is null or experience_level in ('beginner', 'intermediate', 'advanced')
  ),
  constraint onboarding_drafts_days_check check (
    training_days_per_week is null or training_days_per_week between 1 and 7
  ),
  constraint onboarding_drafts_duration_check check (
    preferred_workout_duration_minutes is null
    or preferred_workout_duration_minutes in (15, 30, 45, 60, 90)
  ),
  constraint onboarding_drafts_location_check check (
    training_location is null or training_location in ('home', 'gym')
  ),
  constraint onboarding_drafts_equipment_check check (
    available_equipment <@ array[
      'bodyweight', 'dumbbells', 'resistance_bands', 'barbell', 'bench',
      'kettlebells', 'machines', 'cardio_equipment'
    ]::text[]
  ),
  constraint onboarding_drafts_height_check check (
    height_cm is null or height_cm between 60 and 250
  ),
  constraint onboarding_drafts_current_weight_check check (
    current_weight_kg is null or current_weight_kg between 20 and 500
  ),
  constraint onboarding_drafts_target_weight_check check (
    target_weight_kg is null or target_weight_kg between 20 and 500
  ),
  constraint onboarding_drafts_target_goal_check check (
    target_weight_kg is null or 'lose_weight' = any(selected_goal_keys)
  )
);

alter table public.training_preferences enable row level security;
alter table public.body_measurements enable row level security;
alter table public.onboarding_drafts enable row level security;

revoke all on table public.training_preferences, public.body_measurements, public.onboarding_drafts from anon, authenticated;
grant usage on schema public to authenticated;

grant select on table public.training_preferences to authenticated;
grant insert (user_id, experience_level, training_days_per_week, preferred_workout_duration_minutes, training_location, available_equipment)
  on table public.training_preferences to authenticated;
grant update (experience_level, training_days_per_week, preferred_workout_duration_minutes, training_location, available_equipment)
  on table public.training_preferences to authenticated;
grant delete on table public.training_preferences to authenticated;

grant select on table public.body_measurements to authenticated;
grant insert (user_id, measurement_type, value, unit, measured_at)
  on table public.body_measurements to authenticated;
grant update (measurement_type, value, unit, measured_at)
  on table public.body_measurements to authenticated;
grant delete on table public.body_measurements to authenticated;

grant select on table public.onboarding_drafts to authenticated;
grant insert (user_id, current_step, draft_version, selected_goal_keys, experience_level,
  training_days_per_week, preferred_workout_duration_minutes, training_location,
  available_equipment, height_cm, current_weight_kg, target_weight_kg)
  on table public.onboarding_drafts to authenticated;
grant update (current_step, draft_version, selected_goal_keys, experience_level,
  training_days_per_week, preferred_workout_duration_minutes, training_location,
  available_equipment, height_cm, current_weight_kg, target_weight_kg)
  on table public.onboarding_drafts to authenticated;
grant delete on table public.onboarding_drafts to authenticated;

grant insert (goal_key) on table public.fitness_goals to authenticated;
grant update (onboarding_completed_at) on table public.profiles to authenticated;

create policy training_preferences_select_own on public.training_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy training_preferences_insert_own on public.training_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy training_preferences_update_own on public.training_preferences
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy training_preferences_delete_own on public.training_preferences
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy body_measurements_select_own on public.body_measurements
  for select to authenticated using ((select auth.uid()) = user_id);
create policy body_measurements_insert_own on public.body_measurements
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy body_measurements_update_own on public.body_measurements
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy body_measurements_delete_own on public.body_measurements
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy onboarding_drafts_select_own on public.onboarding_drafts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy onboarding_drafts_insert_own on public.onboarding_drafts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy onboarding_drafts_update_own on public.onboarding_drafts
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy onboarding_drafts_delete_own on public.onboarding_drafts
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger training_preferences_set_updated_at
  before update on public.training_preferences
  for each row execute function public.set_updated_at();
create trigger onboarding_drafts_set_updated_at
  before update on public.onboarding_drafts
  for each row execute function public.set_updated_at();

create function public.complete_fitness_onboarding(
  p_goal_keys text[],
  p_experience_level text,
  p_training_days_per_week smallint,
  p_preferred_workout_duration_minutes smallint,
  p_training_location text,
  p_available_equipment text[],
  p_height_cm numeric,
  p_current_weight_kg numeric,
  p_target_weight_kg numeric
)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal_key text;
  v_title text;
  v_completed_at timestamptz;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  if p_goal_keys is null or cardinality(p_goal_keys) = 0
     or not (p_goal_keys <@ array[
       'build_muscle', 'lose_weight', 'improve_endurance', 'get_stronger', 'stay_active'
     ]::text[])
     or cardinality(p_goal_keys) <> (select count(distinct goal_values.value) from unnest(p_goal_keys) as goal_values(value)) then
    raise exception using errcode = '22023', message = 'Choose at least one valid fitness goal.';
  end if;
  if p_experience_level not in ('beginner', 'intermediate', 'advanced') then
    raise exception using errcode = '22023', message = 'Choose a valid experience level.';
  end if;
  if p_training_days_per_week not between 1 and 7 then
    raise exception using errcode = '22023', message = 'Choose training days from 1 to 7.';
  end if;
  if p_preferred_workout_duration_minutes not in (15, 30, 45, 60, 90) then
    raise exception using errcode = '22023', message = 'Choose a valid workout duration.';
  end if;
  if p_training_location not in ('home', 'gym') then
    raise exception using errcode = '22023', message = 'Choose a valid training location.';
  end if;
  if p_available_equipment is null or not (p_available_equipment <@ array[
    'bodyweight', 'dumbbells', 'resistance_bands', 'barbell', 'bench',
    'kettlebells', 'machines', 'cardio_equipment'
  ]::text[]) then
    raise exception using errcode = '22023', message = 'Choose valid equipment options.';
  end if;
  if p_height_cm is not null and p_height_cm not between 60 and 250 then
    raise exception using errcode = '22023', message = 'Height is outside the supported range.';
  end if;
  if p_current_weight_kg is not null and p_current_weight_kg not between 20 and 500 then
    raise exception using errcode = '22023', message = 'Weight is outside the supported range.';
  end if;
  if p_target_weight_kg is not null and (
    p_target_weight_kg not between 20 and 500 or not ('lose_weight' = any(p_goal_keys))
  ) then
    raise exception using errcode = '22023', message = 'Target weight requires the weight-loss goal and a valid value.';
  end if;

  select profiles.onboarding_completed_at into v_completed_at
  from public.profiles as profiles
  where profiles.id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Profile not found.';
  end if;
  if v_completed_at is not null then
    return v_completed_at;
  end if;

  insert into public.training_preferences (
    user_id, experience_level, training_days_per_week,
    preferred_workout_duration_minutes, training_location, available_equipment
  ) values (
    v_user_id, p_experience_level, p_training_days_per_week,
    p_preferred_workout_duration_minutes, p_training_location, p_available_equipment
  )
  on conflict (user_id) do update set
    experience_level = excluded.experience_level,
    training_days_per_week = excluded.training_days_per_week,
    preferred_workout_duration_minutes = excluded.preferred_workout_duration_minutes,
    training_location = excluded.training_location,
    available_equipment = excluded.available_equipment;

  foreach v_goal_key in array p_goal_keys loop
    v_title := case v_goal_key
      when 'build_muscle' then 'Build muscle'
      when 'lose_weight' then 'Lose weight'
      when 'improve_endurance' then 'Improve endurance'
      when 'get_stronger' then 'Get stronger'
      else 'Stay active'
    end;
    insert into public.fitness_goals (user_id, goal_key, title, target_value, target_unit)
    values (
      v_user_id,
      v_goal_key,
      v_title,
      case when v_goal_key = 'lose_weight' then p_target_weight_kg else null end,
      case when v_goal_key = 'lose_weight' and p_target_weight_kg is not null then 'kg' else null end
    )
    on conflict (user_id, goal_key) where goal_key is not null do update set
      title = excluded.title,
      target_value = coalesce(excluded.target_value, public.fitness_goals.target_value),
      target_unit = coalesce(excluded.target_unit, public.fitness_goals.target_unit);
  end loop;

  if p_height_cm is not null then
    insert into public.body_measurements (user_id, measurement_type, value, unit)
    values (v_user_id, 'height', p_height_cm, 'cm');
  end if;
  if p_current_weight_kg is not null then
    insert into public.body_measurements (user_id, measurement_type, value, unit)
    values (v_user_id, 'weight', p_current_weight_kg, 'kg');
  end if;

  update public.profiles
    set onboarding_completed_at = now()
    where id = v_user_id
    returning onboarding_completed_at into v_completed_at;

  delete from public.onboarding_drafts where user_id = v_user_id;
  return v_completed_at;
end;
$$;

revoke all on function public.complete_fitness_onboarding(
  text[], text, smallint, smallint, text, text[], numeric, numeric, numeric
) from public, anon, authenticated;
grant execute on function public.complete_fitness_onboarding(
  text[], text, smallint, smallint, text, text[], numeric, numeric, numeric
) to authenticated;
