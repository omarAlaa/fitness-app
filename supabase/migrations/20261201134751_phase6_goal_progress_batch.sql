create or replace function public.get_goals_progress()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  return (
    select coalesce(jsonb_agg(public.get_goal_progress(goal.id)
      order by goal.created_at desc, goal.id desc), '[]'::jsonb)
    from public.fitness_goals goal
    where goal.user_id = v_user_id
  );
end;
$$;

