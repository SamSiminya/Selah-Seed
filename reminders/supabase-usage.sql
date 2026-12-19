-- Selah Seed: anonymous usage counter for the dashboard (stats.html).
-- Paste all of this into Supabase > SQL Editor and click Run. Safe to run again.
-- Each phone gets a random id (no names, emails or locations). The app can only add counts;
-- only someone with the dashboard passcode can read the totals.

create table if not exists public.usage_events (
  device     uuid not null,
  kind       text not null check (kind in ('open','install','share','arrive')),
  day        date not null,
  platform   text not null default 'other',
  n          int  not null default 1,
  created_at timestamptz not null default now(),
  primary key (device, kind, day)
);
alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;

-- The app calls this: one "open" per phone per day, one "install" and "arrive" per phone ever, shares counted.
create or replace function public.selah_track(dev uuid, k text, plat text)
returns void
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if k not in ('open','install','share','arrive') then return; end if;
  if plat not in ('android','ios','desktop') then plat := 'other'; end if;
  if k in ('install','arrive') and exists (select 1 from usage_events where device = dev and kind = k) then return; end if;
  insert into usage_events (device, kind, day, platform) values (dev, k, today, plat)
  on conflict (device, kind, day) do update
    set n = case when excluded.kind = 'share' then least(usage_events.n + 1, 50) else usage_events.n end;
end $$;

-- The dashboard calls this with the passcode. Wrong passcode returns nothing.
create or replace function public.selah_stats(token text)
returns json
language plpgsql security definer set search_path = public, extensions as $$
declare today date := (now() at time zone 'Africa/Johannesburg')::date; result json;
begin
  if encode(extensions.digest(token, 'sha256'), 'hex') <> '88ede2d7b9edcb37ddd4d3174c51921967f75dded8247261997faa41b56e231e' then
    return null;
  end if;
  with firsts as (select device, min(day) as first_day from usage_events group by device),
  opens as (select device, day from usage_events where kind = 'open'),
  latest_plat as (select distinct on (device) device, platform from usage_events order by device, day desc)
  select json_build_object(
    'today',       today,
    'users',       (select count(*) from firsts),
    'new_today',   (select count(*) from firsts where first_day = today),
    'active_today',(select count(distinct device) from opens where day = today),
    'active_7',    (select count(distinct device) from opens where day > today - 7),
    'active_30',   (select count(distinct device) from opens where day > today - 30),
    'installs',    (select count(*) from usage_events where kind = 'install'),
    'shares',      (select coalesce(sum(n), 0) from usage_events where kind = 'share'),
    'sharers',     (select count(distinct device) from usage_events where kind = 'share'),
    'arrivals',    (select count(*) from usage_events where kind = 'arrive'),
    'reminders',   (select count(*) from push_subs),
    'platforms',   (select coalesce(json_object_agg(platform, c), '{}'::json) from (select platform, count(*) c from latest_plat group by platform) p),
    'daily',       (select json_agg(json_build_object('day', d, 'active', (select count(distinct device) from opens where day = d), 'new', (select count(*) from firsts where first_day = d)) order by d)
                    from generate_series(today - 29, today, interval '1 day') g(dd), lateral (select dd::date d) x)
  ) into result;
  return result;
end $$;

revoke all on function public.selah_track(uuid, text, text) from public;
revoke all on function public.selah_stats(text) from public;
grant usage on schema public to anon;
grant execute on function public.selah_track(uuid, text, text) to anon;
grant execute on function public.selah_stats(text) to anon;
