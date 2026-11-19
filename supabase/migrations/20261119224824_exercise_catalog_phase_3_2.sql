-- Phase 3.2: authenticated, read-only exercise catalog.
-- Catalog administration stays in reviewed migrations / trusted operations.

create extension if not exists pg_trgm with schema extensions;

create table public.exercise_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  sort_order smallint not null default 0,
  constraint exercise_categories_slug_length check (char_length(btrim(slug)) between 1 and 80),
  constraint exercise_categories_name_length check (char_length(btrim(name)) between 1 and 80)
);

create table public.muscle_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  sort_order smallint not null default 0,
  constraint muscle_groups_slug_length check (char_length(btrim(slug)) between 1 and 80),
  constraint muscle_groups_name_length check (char_length(btrim(name)) between 1 and 80)
);

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  sort_order smallint not null default 0,
  constraint equipment_slug_length check (char_length(btrim(slug)) between 1 and 80),
  constraint equipment_name_length check (char_length(btrim(name)) between 1 and 80)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  category_id uuid not null references public.exercise_categories(id),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_slug_length check (char_length(btrim(slug)) between 1 and 100),
  constraint exercises_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint exercises_description_length check (char_length(btrim(description)) > 0)
);

create table public.exercise_instructions (
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  step_number smallint not null check (step_number > 0),
  instruction text not null,
  primary key (exercise_id, step_number),
  constraint exercise_instructions_text_length check (char_length(btrim(instruction)) > 0)
);

create table public.exercise_muscle_groups (
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  muscle_group_id uuid not null references public.muscle_groups(id),
  target_role text not null check (target_role in ('primary', 'secondary')),
  primary key (exercise_id, muscle_group_id)
);

create table public.exercise_equipment (
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  equipment_id uuid not null references public.equipment(id),
  primary key (exercise_id, equipment_id)
);

create table public.exercise_media (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video')),
  storage_path text,
  external_url text,
  alt_text text,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint exercise_media_one_source check (
    (storage_path is not null and external_url is null)
    or (storage_path is null and external_url is not null)
  ),
  constraint exercise_media_nonempty_source check (
    (storage_path is null or char_length(btrim(storage_path)) > 0)
    and (external_url is null or char_length(btrim(external_url)) > 0)
  )
);

create index exercises_active_name_idx on public.exercises (name, id) where is_active;
create index exercises_category_difficulty_idx on public.exercises (category_id, difficulty, name, id);
create index exercises_name_trgm_idx on public.exercises using gin (name extensions.gin_trgm_ops);
create index exercise_muscle_groups_muscle_exercise_idx
  on public.exercise_muscle_groups (muscle_group_id, exercise_id);
create index exercise_muscle_groups_role_idx
  on public.exercise_muscle_groups (target_role, exercise_id);
create index exercise_equipment_equipment_exercise_idx
  on public.exercise_equipment (equipment_id, exercise_id);
create index exercise_media_exercise_order_idx on public.exercise_media (exercise_id, sort_order, id);

create trigger exercises_set_updated_at
  before update on public.exercises
  for each row execute function public.set_updated_at();

alter table public.exercise_categories enable row level security;
alter table public.muscle_groups enable row level security;
alter table public.equipment enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_instructions enable row level security;
alter table public.exercise_muscle_groups enable row level security;
alter table public.exercise_equipment enable row level security;
alter table public.exercise_media enable row level security;

revoke all on table public.exercise_categories, public.muscle_groups, public.equipment,
  public.exercises, public.exercise_instructions, public.exercise_muscle_groups,
  public.exercise_equipment, public.exercise_media from anon, authenticated;
grant select on table public.exercise_categories, public.muscle_groups, public.equipment,
  public.exercises, public.exercise_instructions, public.exercise_muscle_groups,
  public.exercise_equipment, public.exercise_media to authenticated;

create policy exercise_categories_authenticated_read on public.exercise_categories
  for select to authenticated using (true);
create policy muscle_groups_authenticated_read on public.muscle_groups
  for select to authenticated using (true);
create policy equipment_authenticated_read on public.equipment
  for select to authenticated using (true);
create policy exercises_authenticated_read on public.exercises
  for select to authenticated using (true);
create policy exercise_instructions_authenticated_read on public.exercise_instructions
  for select to authenticated using (true);
create policy exercise_muscle_groups_authenticated_read on public.exercise_muscle_groups
  for select to authenticated using (true);
create policy exercise_equipment_authenticated_read on public.exercise_equipment
  for select to authenticated using (true);
create policy exercise_media_authenticated_read on public.exercise_media
  for select to authenticated using (true);

insert into public.exercise_categories (slug, name, sort_order) values
  ('strength', 'Strength', 1),
  ('mobility', 'Mobility', 2),
  ('cardio', 'Cardio', 3),
  ('plyometric', 'Plyometric', 4),
  ('warm-up', 'Warm-up', 5)
on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order;

insert into public.muscle_groups (slug, name, sort_order) values
  ('chest', 'Chest', 1), ('back', 'Back', 2), ('shoulders', 'Shoulders', 3),
  ('biceps', 'Biceps', 4), ('triceps', 'Triceps', 5), ('legs', 'Legs', 6),
  ('glutes', 'Glutes', 7), ('core', 'Core', 8)
on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order;

insert into public.equipment (slug, name, sort_order) values
  ('bodyweight', 'Bodyweight', 1), ('dumbbells', 'Dumbbells', 2),
  ('barbell', 'Barbell', 3), ('bench', 'Bench', 4),
  ('resistance-bands', 'Resistance bands', 5), ('cable-machine', 'Cable machine', 6),
  ('pull-up-bar', 'Pull-up bar', 7), ('kettlebell', 'Kettlebell', 8)
on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order;

with seed(slug, name, description, category_slug, difficulty) as (values
  ('push-up', 'Push-up', 'Lower and press your body using a controlled chest-focused movement.', 'strength', 'beginner'),
  ('dumbbell-bench-press', 'Dumbbell bench press', 'Press dumbbells from chest level while lying on a bench.', 'strength', 'beginner'),
  ('barbell-bench-press', 'Barbell bench press', 'Lower a barbell to the chest and press it upward with control.', 'strength', 'intermediate'),
  ('bent-over-dumbbell-row', 'Bent-over dumbbell row', 'Hinge at the hips and row dumbbells toward your torso.', 'strength', 'beginner'),
  ('lat-pulldown', 'Lat pulldown', 'Pull the cable bar toward your upper chest while keeping your torso steady.', 'strength', 'beginner'),
  ('inverted-row', 'Inverted row', 'Pull your chest toward a fixed bar while keeping your body straight.', 'strength', 'intermediate'),
  ('pike-push-up', 'Pike push-up', 'Lower your head between your hands from a pike position and press back up.', 'strength', 'intermediate'),
  ('dumbbell-shoulder-press', 'Dumbbell shoulder press', 'Press dumbbells overhead without arching your lower back.', 'strength', 'beginner'),
  ('lateral-raise', 'Lateral raise', 'Raise light dumbbells out to shoulder height with a slight elbow bend.', 'strength', 'beginner'),
  ('dumbbell-curl', 'Dumbbell curl', 'Curl dumbbells toward your shoulders while keeping your elbows close to your sides.', 'strength', 'beginner'),
  ('hammer-curl', 'Hammer curl', 'Curl dumbbells with palms facing each other and steady upper arms.', 'strength', 'beginner'),
  ('resistance-band-curl', 'Resistance-band curl', 'Stand on a band and curl its handles toward your shoulders.', 'strength', 'beginner'),
  ('bench-dip', 'Bench dip', 'Bend your elbows to lower your hips beside a stable bench, then press up.', 'strength', 'intermediate'),
  ('overhead-dumbbell-extension', 'Overhead dumbbell extension', 'Lower a dumbbell behind your head and extend your elbows overhead.', 'strength', 'beginner'),
  ('close-grip-push-up', 'Close-grip push-up', 'Perform a push-up with hands close under your chest to emphasize the triceps.', 'strength', 'intermediate'),
  ('bodyweight-squat', 'Bodyweight squat', 'Sit your hips down and back, then stand while keeping your knees aligned.', 'strength', 'beginner'),
  ('goblet-squat', 'Goblet squat', 'Hold a kettlebell at your chest, squat with control, and stand tall.', 'strength', 'beginner'),
  ('romanian-deadlift', 'Romanian deadlift', 'Hinge at the hips while lowering the bar along your legs, then stand.', 'strength', 'intermediate'),
  ('reverse-lunge', 'Reverse lunge', 'Step one foot back, lower both knees, then drive through the front foot to stand.', 'strength', 'beginner'),
  ('glute-bridge', 'Glute bridge', 'Raise your hips from the floor by squeezing your glutes, then lower slowly.', 'strength', 'beginner'),
  ('hip-thrust', 'Hip thrust', 'Extend your hips from a bench-supported position, pause, then lower with control.', 'strength', 'intermediate'),
  ('resistance-band-kickback', 'Resistance-band kickback', 'Extend one leg back against band tension while keeping your torso stable.', 'strength', 'beginner'),
  ('plank', 'Plank', 'Hold a straight line from shoulders to ankles while bracing your abdomen.', 'strength', 'beginner'),
  ('dead-bug', 'Dead bug', 'Lower opposite arm and leg while keeping your lower back gently against the floor.', 'strength', 'beginner')
)
insert into public.exercises (slug, name, description, category_id, difficulty)
select seed.slug, seed.name, seed.description, category.id, seed.difficulty
from seed join public.exercise_categories as category on category.slug = seed.category_slug
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  category_id = excluded.category_id,
  difficulty = excluded.difficulty;

with seed(slug, step_number, instruction) as (values
  ('push-up', 1, 'Start in a high plank with hands just wider than shoulder width.'), ('push-up', 2, 'Lower your chest under control, then press back to the starting position.'),
  ('dumbbell-bench-press', 1, 'Lie on a bench with dumbbells over your chest and feet planted.'), ('dumbbell-bench-press', 2, 'Lower the weights beside your chest, then press them up without locking abruptly.'),
  ('barbell-bench-press', 1, 'Set your shoulder blades on the bench and grip the bar evenly.'), ('barbell-bench-press', 2, 'Lower the bar to your chest and press it upward over your shoulders.'),
  ('bent-over-dumbbell-row', 1, 'Hinge at your hips with a flat back and let the dumbbells hang.'), ('bent-over-dumbbell-row', 2, 'Pull your elbows toward your hips, then lower the weights slowly.'),
  ('lat-pulldown', 1, 'Sit tall and grip the bar wider than shoulder width.'), ('lat-pulldown', 2, 'Pull the bar to your upper chest, then return it overhead with control.'),
  ('inverted-row', 1, 'Set a secure bar, hold it, and keep your body straight beneath it.'), ('inverted-row', 2, 'Pull your chest to the bar and lower until your arms extend.'),
  ('pike-push-up', 1, 'Start with hands on the floor and hips raised into a pike.'), ('pike-push-up', 2, 'Bend your elbows to lower your head, then press back up.'),
  ('dumbbell-shoulder-press', 1, 'Hold dumbbells at shoulder height with your wrists stacked over elbows.'), ('dumbbell-shoulder-press', 2, 'Press overhead, then lower the weights slowly to shoulder height.'),
  ('lateral-raise', 1, 'Stand tall with light dumbbells at your sides and elbows softly bent.'), ('lateral-raise', 2, 'Raise arms to shoulder height, then lower without swinging.'),
  ('dumbbell-curl', 1, 'Stand tall with arms extended and palms facing forward.'), ('dumbbell-curl', 2, 'Curl the weights toward your shoulders, then lower slowly.'),
  ('hammer-curl', 1, 'Hold dumbbells at your sides with palms facing inward.'), ('hammer-curl', 2, 'Curl while keeping palms inward and elbows close to your torso.'),
  ('resistance-band-curl', 1, 'Stand on the middle of the band and hold both ends.'), ('resistance-band-curl', 2, 'Curl your hands toward your shoulders and return slowly.'),
  ('bench-dip', 1, 'Place hands on a stable bench and move your hips just in front of it.'), ('bench-dip', 2, 'Bend elbows to lower, then press through your palms to rise.'),
  ('overhead-dumbbell-extension', 1, 'Hold one dumbbell overhead with elbows pointing forward.'), ('overhead-dumbbell-extension', 2, 'Bend elbows to lower behind your head, then extend them.'),
  ('close-grip-push-up', 1, 'Set up in a high plank with hands close beneath your chest.'), ('close-grip-push-up', 2, 'Lower with elbows near your sides, then press back up.'),
  ('bodyweight-squat', 1, 'Stand with feet about shoulder width and brace your trunk.'), ('bodyweight-squat', 2, 'Sit hips back and down, then push through your feet to stand.'),
  ('goblet-squat', 1, 'Hold a kettlebell close to your chest with feet comfortably apart.'), ('goblet-squat', 2, 'Squat between your hips while keeping your chest lifted, then stand.'),
  ('romanian-deadlift', 1, 'Hold the bar in front of your thighs and soften your knees.'), ('romanian-deadlift', 2, 'Push hips back as the bar tracks down your legs, then stand by driving hips forward.'),
  ('reverse-lunge', 1, 'Stand tall with feet hip width apart.'), ('reverse-lunge', 2, 'Step back and lower under control, then push through the front foot to return.'),
  ('glute-bridge', 1, 'Lie on your back with knees bent and feet planted near your hips.'), ('glute-bridge', 2, 'Squeeze your glutes to lift your hips, then lower slowly.'),
  ('hip-thrust', 1, 'Rest your upper back on a stable bench with feet planted.'), ('hip-thrust', 2, 'Drive hips upward until your torso is level, then lower under control.'),
  ('resistance-band-kickback', 1, 'Secure a band and brace your hands on a stable support.'), ('resistance-band-kickback', 2, 'Extend one leg back without arching your back, then return slowly.'),
  ('plank', 1, 'Place forearms on the floor with elbows under shoulders.'), ('plank', 2, 'Brace your trunk and hold a straight line from head to heels.'),
  ('dead-bug', 1, 'Lie on your back with arms raised and knees bent above your hips.'), ('dead-bug', 2, 'Extend opposite arm and leg without lifting your lower back, then switch sides.')
)
insert into public.exercise_instructions (exercise_id, step_number, instruction)
select exercise.id, seed.step_number, seed.instruction
from seed join public.exercises as exercise on exercise.slug = seed.slug
on conflict (exercise_id, step_number) do update set instruction = excluded.instruction;

with seed(slug, muscle_slug, target_role) as (values
  ('push-up', 'chest', 'primary'), ('push-up', 'triceps', 'secondary'), ('push-up', 'shoulders', 'secondary'),
  ('dumbbell-bench-press', 'chest', 'primary'), ('dumbbell-bench-press', 'triceps', 'secondary'), ('dumbbell-bench-press', 'shoulders', 'secondary'),
  ('barbell-bench-press', 'chest', 'primary'), ('barbell-bench-press', 'triceps', 'secondary'), ('barbell-bench-press', 'shoulders', 'secondary'),
  ('bent-over-dumbbell-row', 'back', 'primary'), ('bent-over-dumbbell-row', 'biceps', 'secondary'),
  ('lat-pulldown', 'back', 'primary'), ('lat-pulldown', 'biceps', 'secondary'),
  ('inverted-row', 'back', 'primary'), ('inverted-row', 'biceps', 'secondary'),
  ('pike-push-up', 'shoulders', 'primary'), ('pike-push-up', 'triceps', 'secondary'),
  ('dumbbell-shoulder-press', 'shoulders', 'primary'), ('dumbbell-shoulder-press', 'triceps', 'secondary'),
  ('lateral-raise', 'shoulders', 'primary'),
  ('dumbbell-curl', 'biceps', 'primary'), ('hammer-curl', 'biceps', 'primary'),
  ('resistance-band-curl', 'biceps', 'primary'),
  ('bench-dip', 'triceps', 'primary'), ('bench-dip', 'chest', 'secondary'),
  ('overhead-dumbbell-extension', 'triceps', 'primary'),
  ('close-grip-push-up', 'triceps', 'primary'), ('close-grip-push-up', 'chest', 'secondary'),
  ('bodyweight-squat', 'legs', 'primary'), ('bodyweight-squat', 'glutes', 'secondary'),
  ('goblet-squat', 'legs', 'primary'), ('goblet-squat', 'glutes', 'secondary'),
  ('romanian-deadlift', 'legs', 'primary'), ('romanian-deadlift', 'glutes', 'secondary'), ('romanian-deadlift', 'back', 'secondary'),
  ('reverse-lunge', 'legs', 'primary'), ('reverse-lunge', 'glutes', 'secondary'),
  ('glute-bridge', 'glutes', 'primary'), ('glute-bridge', 'core', 'secondary'),
  ('hip-thrust', 'glutes', 'primary'), ('hip-thrust', 'legs', 'secondary'),
  ('resistance-band-kickback', 'glutes', 'primary'),
  ('plank', 'core', 'primary'), ('plank', 'shoulders', 'secondary'),
  ('dead-bug', 'core', 'primary')
)
insert into public.exercise_muscle_groups (exercise_id, muscle_group_id, target_role)
select exercise.id, muscle.id, seed.target_role
from seed
join public.exercises as exercise on exercise.slug = seed.slug
join public.muscle_groups as muscle on muscle.slug = seed.muscle_slug
on conflict (exercise_id, muscle_group_id) do update set target_role = excluded.target_role;

with seed(slug, equipment_slug) as (values
  ('push-up', 'bodyweight'), ('dumbbell-bench-press', 'dumbbells'), ('dumbbell-bench-press', 'bench'),
  ('barbell-bench-press', 'barbell'), ('barbell-bench-press', 'bench'),
  ('bent-over-dumbbell-row', 'dumbbells'), ('lat-pulldown', 'cable-machine'),
  ('inverted-row', 'bodyweight'), ('inverted-row', 'pull-up-bar'),
  ('pike-push-up', 'bodyweight'), ('dumbbell-shoulder-press', 'dumbbells'), ('lateral-raise', 'dumbbells'),
  ('dumbbell-curl', 'dumbbells'), ('hammer-curl', 'dumbbells'),
  ('resistance-band-curl', 'resistance-bands'), ('bench-dip', 'bench'),
  ('overhead-dumbbell-extension', 'dumbbells'), ('close-grip-push-up', 'bodyweight'),
  ('bodyweight-squat', 'bodyweight'), ('goblet-squat', 'kettlebell'),
  ('romanian-deadlift', 'barbell'), ('reverse-lunge', 'bodyweight'),
  ('glute-bridge', 'bodyweight'), ('hip-thrust', 'bench'),
  ('resistance-band-kickback', 'resistance-bands'), ('plank', 'bodyweight'), ('dead-bug', 'bodyweight')
)
insert into public.exercise_equipment (exercise_id, equipment_id)
select exercise.id, equipment.id
from seed
join public.exercises as exercise on exercise.slug = seed.slug
join public.equipment on equipment.slug = seed.equipment_slug
on conflict do nothing;

insert into storage.buckets (id, name, public)
values ('exercise-media', 'exercise-media', false)
on conflict (id) do nothing;

create policy exercise_media_authenticated_storage_read on storage.objects
  for select to authenticated
  using (bucket_id = 'exercise-media');
