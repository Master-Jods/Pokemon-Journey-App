create table public.crown_event_state (
  event_id text primary key,
  revision bigint not null check (revision >= 1),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.crown_event_revision (
  event_id text primary key,
  revision bigint not null
);

alter table public.crown_event_state enable row level security;
alter table public.crown_event_revision enable row level security;
revoke all on public.crown_event_state, public.crown_event_revision from anon, authenticated;
grant select, insert, update on public.crown_event_state, public.crown_event_revision to service_role;

create function public.crown_write_event(p_event_id text, p_expected bigint, p_payload jsonb)
returns bigint
language plpgsql
set search_path = ''
as $$
declare next_revision bigint;
begin
  if p_expected = 0 then
    insert into public.crown_event_state(event_id, revision, payload)
    values(p_event_id, 1, p_payload)
    on conflict (event_id) do nothing
    returning revision into next_revision;
  else
    update public.crown_event_state
    set revision=revision+1, payload=p_payload, updated_at=now()
    where event_id=p_event_id and revision=p_expected
    returning revision into next_revision;
  end if;
  if next_revision is null then
    raise exception 'Crown state revision conflict' using errcode = '40001';
  end if;
  insert into public.crown_event_revision(event_id,revision)
  values(p_event_id,next_revision)
  on conflict (event_id) do update set revision=excluded.revision;
  return next_revision;
end;
$$;

revoke all on function public.crown_write_event(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.crown_write_event(text,bigint,jsonb) to service_role;
alter publication supabase_realtime add table public.crown_event_revision;
