-- Seed licensed exercise media and preserve creator, source, and license details.
alter table public.exercise_media
  add column if not exists attribution_text text,
  add column if not exists source_url text,
  add column if not exists license_url text;

with media_seed (
  exercise_slug,
  external_url,
  alt_text,
  sort_order,
  attribution_text,
  source_url,
  license_url
) as (
  values
    ('push-up', 'https://wger.de/media/exercise-images/1551/a6a9e561-3965-45c6-9f2b-ee671e1a3a45.png', 'Push-up demonstration', 0, 'Image by Settebello via wger.', 'https://wger.de/api/v2/exerciseimage/524/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('dumbbell-bench-press', 'https://wger.de/media/exercise-images/97/Dumbbell-bench-press-1.png', 'Dumbbell bench press demonstration', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/113/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('barbell-bench-press', 'https://wger.de/media/exercise-images/192/Bench-press-1.png', 'Barbell bench press starting position', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/68/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('barbell-bench-press', 'https://wger.de/media/exercise-images/192/Bench-press-2.png', 'Barbell bench press finishing position', 1, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/70/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('bent-over-dumbbell-row', 'https://wger.de/media/exercise-images/81/a751a438-ae2d-4751-8d61-cef0e9292174.png', 'Bent-over dumbbell row demonstration', 0, 'Image by Franpol via wger.', 'https://wger.de/api/v2/exerciseimage/410/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('lat-pulldown', 'https://wger.de/media/exercise-images/1127/4942b7c0-6bda-4983-88e5-86547c3d445e.png', 'Lat pulldown demonstration', 0, 'Image by Franpol via wger.', 'https://wger.de/api/v2/exerciseimage/392/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('inverted-row', 'https://wger.de/media/exercise-images/1198/864906ac-4ac7-4e52-a886-c6bb97950a9f.jpg', 'Inverted row demonstration', 0, 'Image by Gavru via wger.', 'https://wger.de/api/v2/exerciseimage/428/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('pike-push-up', 'https://wger.de/media/exercise-images/454/447f3c17-405f-46e0-b138-65c2a8caaab0.png', 'Pike push-up demonstration', 0, 'Image creator not listed by wger; sourced from wger.', 'https://wger.de/api/v2/exerciseimage/697/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('dumbbell-shoulder-press', 'https://wger.de/media/exercise-images/123/dumbbell-shoulder-press-large-1.png', 'Dumbbell shoulder press starting position', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/173/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('dumbbell-shoulder-press', 'https://wger.de/media/exercise-images/123/dumbbell-shoulder-press-large-2.png', 'Dumbbell shoulder press finishing position', 1, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/174/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('lateral-raise', 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png', 'Lateral raise starting position', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/177/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('lateral-raise', 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-1.png', 'Lateral raise finishing position', 1, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/178/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('dumbbell-curl', 'https://wger.de/media/exercise-images/81/Biceps-curl-1.png', 'Dumbbell curl starting position', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/23/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('dumbbell-curl', 'https://wger.de/media/exercise-images/81/Biceps-curl-2.png', 'Dumbbell curl finishing position', 1, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/24/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('hammer-curl', 'https://wger.de/media/exercise-images/86/Bicep-hammer-curl-1.png', 'Hammer curl starting position', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/47/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('hammer-curl', 'https://wger.de/media/exercise-images/86/Bicep-hammer-curl-2.png', 'Hammer curl finishing position', 1, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/48/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('bench-dip', 'https://wger.de/media/exercise-images/83/Bench-dips-1.png', 'Bench dip starting position', 0, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/35/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('bench-dip', 'https://wger.de/media/exercise-images/83/Bench-dips-2.png', 'Bench dip finishing position', 1, 'Image by Everkinetic via wger.', 'https://wger.de/api/v2/exerciseimage/36/', 'https://creativecommons.org/licenses/by-sa/3.0/'),
    ('close-grip-push-up', 'https://wger.de/media/exercise-images/1086/b2ee8d9b-0480-4992-8494-c223b37c2696.jpg', 'Close-grip push-up demonstration', 0, 'Image by philip via wger.', 'https://wger.de/api/v2/exerciseimage/326/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('goblet-squat', 'https://wger.de/media/exercise-images/203/1c052351-2af0-4227-aeb0-244008e4b0a8.jpeg', 'Goblet squat starting position', 0, 'Image by philip via wger.', 'https://wger.de/api/v2/exerciseimage/328/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('goblet-squat', 'https://wger.de/media/exercise-images/203/2ab30113-4e08-4d39-9d23-d901ce2c0971.jpeg', 'Goblet squat finishing position', 1, 'Image by philip via wger.', 'https://wger.de/api/v2/exerciseimage/329/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('romanian-deadlift', 'https://wger.de/media/exercise-images/507/13d526ab-12fc-461e-828a-051dd7c13fb1.png', 'Romanian deadlift demonstration', 0, 'Image creator not listed by wger; sourced from wger.', 'https://wger.de/api/v2/exerciseimage/715/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('reverse-lunge', 'https://wger.de/media/exercise-images/999/d0931eb3-8db0-4049-bb08-aa4036072056.jfif', 'Reverse lunge starting position', 0, 'Image by philip via wger.', 'https://wger.de/api/v2/exerciseimage/335/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('reverse-lunge', 'https://wger.de/media/exercise-images/999/8548b2d2-004d-48b4-95fd-b1b25f4e53d0.jfif', 'Reverse lunge finishing position', 1, 'Image by philip via wger.', 'https://wger.de/api/v2/exerciseimage/336/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('glute-bridge', 'https://wger.de/media/exercise-images/265/7528acb4-b2cc-4b75-b6ae-d514cbd4f78b.png', 'Glute bridge demonstration', 0, 'Image creator not listed by wger; sourced from wger.', 'https://wger.de/api/v2/exerciseimage/712/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('hip-thrust', 'https://wger.de/media/exercise-images/294/dadbda04-7720-4f0f-8dd6-2d6c919bf875.webp', 'Hip thrust demonstration', 0, 'Image by gustavo5 via wger.', 'https://wger.de/api/v2/exerciseimage/747/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('resistance-band-kickback', 'https://wger.de/media/exercise-images/1613/a851fe9d-771f-44da-82f0-799e02ae3fd1.jpg', 'Resistance-band glute kickback demonstration', 0, 'Image creator not listed by wger; sourced from wger.', 'https://wger.de/api/v2/exerciseimage/553/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('plank', 'https://wger.de/media/exercise-images/458/b7bd9c28-9f1d-4647-bd17-ab6a3adf5770.png', 'Plank demonstration, position one', 0, 'Image by utkb via wger.', 'https://wger.de/api/v2/exerciseimage/346/', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    ('plank', 'https://wger.de/media/exercise-images/458/902e6836-394e-458b-b94e-101d714294e2.png', 'Plank demonstration, position two', 1, 'Image by utkb via wger.', 'https://wger.de/api/v2/exerciseimage/347/', 'https://creativecommons.org/licenses/by-sa/4.0/')
)
insert into public.exercise_media (
  exercise_id,
  media_type,
  external_url,
  alt_text,
  sort_order,
  attribution_text,
  source_url,
  license_url
)
select
  exercise.id,
  'image',
  media_seed.external_url,
  media_seed.alt_text,
  media_seed.sort_order,
  media_seed.attribution_text,
  media_seed.source_url,
  media_seed.license_url
from media_seed
join public.exercises as exercise on exercise.slug = media_seed.exercise_slug
where not exists (
  select 1
  from public.exercise_media as existing
  where existing.exercise_id = exercise.id
    and existing.external_url = media_seed.external_url
);