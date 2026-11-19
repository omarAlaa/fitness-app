create or replace function public.guard_onboarding_completion()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.onboarding_completed_at is null and new.onboarding_completed_at is not null then
    if not exists (
      select 1 from public.training_preferences
      where user_id = new.id
    ) or not exists (
      select 1 from public.fitness_goals
      where user_id = new.id and goal_key is not null
    ) then
      raise exception using
        errcode = '23514',
        message = 'Required onboarding records must be saved before completion.';
    end if;
  end if;

  if old.onboarding_completed_at is not null and new.onboarding_completed_at is null then
    raise exception using
      errcode = '23514',
      message = 'Onboarding completion cannot be cleared.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_onboarding_completion() from public, anon, authenticated;

create trigger profiles_guard_onboarding_completion
before update of onboarding_completed_at on public.profiles
for each row
execute function public.guard_onboarding_completion();
