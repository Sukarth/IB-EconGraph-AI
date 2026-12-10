-- ============================================================================
-- IB EconGraph AI — Supabase schema
-- Run this in the Supabase SQL editor (or `supabase db push`) on a fresh
-- project. Safe to re-run: statements are idempotent where possible.
--
-- Tables:
--   profiles        — one row per user; billing/entitlement state (Polar)
--   projects        — synced project folders
--   graphs          — synced graphs (full Graph JSON in `data`)
--   graph_versions  — version history snapshots (pruned client-side)
--   shares          — public view-only share links (unguessable slug ids)
--   templates       — user's custom component templates
--   ai_usage        — hosted AI generation counters, one row per user/month
--   feedback        — in-app bug reports / suggestions (service role only)
--
-- Entitlement model:
--   The Polar webhook (server, service role) writes pro_status / pro_until.
--   A user is "Pro" while pro_until > now(). Write access to synced data is
--   gated on is_pro(); read access is owner-only but NOT pro-gated, so users
--   whose subscription lapsed can always retrieve their data.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  email                 text,
  display_name          text,
  -- Supporter recognition (opt-in name listed in the README)
  supporter_name        text,
  show_in_supporters    boolean not null default false,
  -- Billing state, written only by the Polar webhook via service role
  pro_status            text not null default 'none',
  pro_until             timestamptz,
  plan_interval         text,
  polar_customer_id     text,
  polar_subscription_id text,
  -- `modifiedAt` of the last Polar subscription event applied to this row. The
  -- webhook refuses to apply an event older than this, which is what stops a
  -- delayed `subscription.active` delivered after a cancellation from handing
  -- entitlement back.
  polar_event_at        timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Added after the initial release; `create table if not exists` above skips
-- existing installs, so bring them forward explicitly.
--
-- Deliberately left NULL for rows that already exist. NULL means "no ordering
-- baseline yet", so the first event for an existing subscriber is applied
-- unordered, and a stale one delivered in that window could extend access it
-- should not have. Seeding now() instead would reject every event stamped
-- before the migration, including a legitimate renewal that was merely slow to
-- arrive. Over-granting one event of access to an existing subscriber is
-- recoverable; cutting off someone who paid is not, and there is no value we
-- could seed that reconstructs the real last-applied time.
alter table public.profiles add column if not exists polar_event_at timestamptz;

alter table public.profiles enable row level security;

-- Create a profile row automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger-only. It must stay SECURITY DEFINER (it inserts the profile row before
-- any user session exists), but it should never be callable via the REST API —
-- revoke EXECUTE so it isn't exposed as an RPC (DB linter 0028/0029).
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Entitlement check used by RLS policies below. SECURITY INVOKER (runs as the
-- caller): every policy calls it as is_pro(auth.uid()), so under the profiles
-- SELECT policy it can only ever read the caller's own row. Kept out of
-- SECURITY DEFINER on purpose — a definer function exposed via PostgREST is
-- what the DB linter (0028/0029) flags, and it isn't needed here.
create or replace function public.is_pro(p_user uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user
      and pro_until is not null
      and pro_until > now()
  );
$$;

revoke execute on function public.is_pro(uuid) from public;
grant execute on function public.is_pro(uuid) to authenticated;

drop policy if exists "profiles: select own" on public.profiles;
create policy "profiles: select own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Users may only edit their harmless profile columns; billing columns are
-- writable exclusively via the service role (column-level privileges).
revoke update on public.profiles from authenticated;
grant update (display_name, supporter_name, show_in_supporters)
  on public.profiles to authenticated;

-- ----------------------------------------------------------------------------
-- projects
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  name          text not null default '',
  description   text not null default '',
  color         text not null default '#3b82f6',
  created_at_ms bigint not null default 0,
  last_modified bigint not null default 0,
  deleted       boolean not null default false,
  updated_at    timestamptz not null default now()
);

create index if not exists projects_user_idx on public.projects (user_id);

alter table public.projects enable row level security;

drop policy if exists "projects: select own" on public.projects;
create policy "projects: select own"
  on public.projects for select
  using (auth.uid() = user_id);

drop policy if exists "projects: insert own (pro)" on public.projects;
create policy "projects: insert own (pro)"
  on public.projects for insert
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "projects: update own (pro)" on public.projects;
create policy "projects: update own (pro)"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "projects: delete own" on public.projects;
create policy "projects: delete own"
  on public.projects for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- graphs
-- ----------------------------------------------------------------------------
create table if not exists public.graphs (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  project_id    uuid,
  title         text not null default '',
  data          jsonb not null default '{}'::jsonb,
  created_at_ms bigint not null default 0,
  last_modified bigint not null default 0,
  deleted       boolean not null default false,
  updated_at    timestamptz not null default now()
);

create index if not exists graphs_user_idx on public.graphs (user_id);

alter table public.graphs enable row level security;

drop policy if exists "graphs: select own" on public.graphs;
create policy "graphs: select own"
  on public.graphs for select
  using (auth.uid() = user_id);

drop policy if exists "graphs: insert own (pro)" on public.graphs;
create policy "graphs: insert own (pro)"
  on public.graphs for insert
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "graphs: update own (pro)" on public.graphs;
create policy "graphs: update own (pro)"
  on public.graphs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "graphs: delete own" on public.graphs;
create policy "graphs: delete own"
  on public.graphs for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- graph_versions — snapshots written on every synced change, pruned to the
-- most recent N per graph by the client via prune_graph_versions().
-- ----------------------------------------------------------------------------
create table if not exists public.graph_versions (
  id            uuid primary key default gen_random_uuid(),
  graph_id      uuid not null,
  user_id       uuid not null references auth.users (id) on delete cascade,
  title         text not null default '',
  data          jsonb not null default '{}'::jsonb,
  last_modified bigint not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists graph_versions_graph_idx
  on public.graph_versions (graph_id, created_at desc);

-- Soft deletes are handled by a trigger further down, but RLS also permits a
-- hard DELETE of a graph row, which would leave its history behind forever
-- (nothing else references graph_id). Cascade covers that path declaratively.
-- Orphans from before this constraint are dropped first, otherwise the
-- constraint cannot validate; their graph is already gone, so they are
-- unreachable rows.
delete from public.graph_versions v
where not exists (select 1 from public.graphs g where g.id = v.graph_id);

do $$
begin
  -- Scoped to the table: constraint names are unique per table, not per
  -- database, so an unqualified lookup can match something else entirely and
  -- skip adding the foreign key this block exists to add.
  if not exists (
    select 1 from pg_constraint
    where conname = 'graph_versions_graph_id_fkey'
      and conrelid = 'public.graph_versions'::regclass
  ) then
    alter table public.graph_versions
      add constraint graph_versions_graph_id_fkey
      foreign key (graph_id) references public.graphs (id) on delete cascade;
  end if;
end;
$$;

alter table public.graph_versions enable row level security;

drop policy if exists "graph_versions: select own" on public.graph_versions;
create policy "graph_versions: select own"
  on public.graph_versions for select
  using (auth.uid() = user_id);

drop policy if exists "graph_versions: insert own (pro)" on public.graph_versions;
create policy "graph_versions: insert own (pro)"
  on public.graph_versions for insert
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "graph_versions: delete own" on public.graph_versions;
create policy "graph_versions: delete own"
  on public.graph_versions for delete
  using (auth.uid() = user_id);

-- Hard ceiling on stored versions per graph, enforced by the database itself.
-- The client asks for 30 (VERSIONS_TO_KEEP), but p_keep below is caller-supplied
-- and a tampered client could pass a huge value, or simply never call prune at
-- all, and grow this table without bound. The insert trigger further down makes
-- the cap unavoidable, so neither trick works.
create or replace function public.graph_version_cap()
returns integer
language sql
immutable
as $$ select 100 $$;

create or replace function public.prune_graph_versions(p_graph uuid, p_keep integer default 30)
returns void
language sql
security invoker
set search_path = public
as $$
  delete from public.graph_versions
  where graph_id = p_graph
    and user_id = auth.uid()
    and id not in (
      select id from public.graph_versions
      where graph_id = p_graph and user_id = auth.uid()
      order by created_at desc
      -- Clamped to [1, cap]: a caller cannot request an unbounded keep count.
      limit least(greatest(p_keep, 1), public.graph_version_cap())
    );
$$;

grant execute on function public.prune_graph_versions(uuid, integer) to authenticated;

-- Enforce the cap on every insert, so retention never depends on the client
-- choosing to call prune_graph_versions(). SECURITY DEFINER because it must
-- delete rows during the caller's insert; it only ever touches the same
-- (graph_id, user_id) pair that was just inserted, so it cannot reach another
-- user's data. Trigger-only, so EXECUTE is revoked (DB linter 0028/0029).
create or replace function public.enforce_graph_version_cap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Serialise per graph. Two devices inserting at once would otherwise each
  -- see the other's row as still-retained and both keep it, leaving more than
  -- the cap. The lock is transaction-scoped and keyed on the graph, so it only
  -- ever blocks a concurrent insert for that same graph.
  perform pg_advisory_xact_lock(hashtextextended(new.graph_id::text, 0));

  delete from public.graph_versions
  where graph_id = new.graph_id
    and user_id = new.user_id
    and id not in (
      select id from public.graph_versions
      where graph_id = new.graph_id and user_id = new.user_id
      order by created_at desc
      limit public.graph_version_cap()
    );
  return null;
end;
$$;

revoke execute on function public.enforce_graph_version_cap() from public, anon, authenticated;

drop trigger if exists graph_versions_enforce_cap on public.graph_versions;
create trigger graph_versions_enforce_cap
  after insert on public.graph_versions
  for each row execute function public.enforce_graph_version_cap();

-- Deleting a graph must take its history with it. Deletion is a soft delete
-- (a tombstone row with deleted = true, so other devices learn about it), and
-- graph_versions has no FK to graphs, so nothing would otherwise ever remove
-- these rows: they would sit in the table until the whole account is deleted.
-- Doing it in the database means it also covers deletes from an older client.
create or replace function public.purge_versions_for_deleted_graph()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.deleted and not coalesce(old.deleted, false) then
    delete from public.graph_versions
    where graph_id = new.id and user_id = new.user_id;
  end if;
  return null;
end;
$$;

revoke execute on function public.purge_versions_for_deleted_graph() from public, anon, authenticated;

drop trigger if exists graphs_purge_versions_on_delete on public.graphs;
create trigger graphs_purge_versions_on_delete
  after insert or update of deleted on public.graphs
  for each row execute function public.purge_versions_for_deleted_graph();

-- ----------------------------------------------------------------------------
-- shares — view-only snapshots addressed by an unguessable slug.
-- Payloads contain diagram data only (never chat history).
--
-- Anonymous access is served ONLY through the get_share() RPC below, which
-- returns just the payload for an exact slug match. The table itself is NOT
-- readable by anon: a blanket `using (true)` SELECT policy would let anyone
-- holding the public publishable key (which authenticates as the `anon` role)
-- bulk-enumerate every share's payload and owner user_id via PostgREST,
-- defeating the point of unguessable slugs.
-- ----------------------------------------------------------------------------
create table if not exists public.shares (
  id         text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('graph', 'project')),
  graph_id   uuid,
  project_id uuid,
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shares_user_idx on public.shares (user_id);
create index if not exists shares_graph_idx on public.shares (graph_id);
create index if not exists shares_project_idx on public.shares (project_id);

-- One live link per piece of content. The client looks up an existing share
-- before minting a slug, but two shares created at once would both miss and
-- each insert a row — and revoking the link shown in the UI would leave the
-- other one publicly readable. Collapse any duplicates that predate these
-- indexes (keeping the most recently updated) so they can be created.
delete from public.shares s
using public.shares t
where s.id <> t.id
  and s.user_id = t.user_id
  and s.kind = t.kind
  and s.graph_id is not distinct from t.graph_id
  and s.project_id is not distinct from t.project_id
  and (s.updated_at, s.id) < (t.updated_at, t.id);

create unique index if not exists shares_one_per_graph
  on public.shares (user_id, graph_id) where kind = 'graph';
create unique index if not exists shares_one_per_project
  on public.shares (user_id, project_id) where kind = 'project';

alter table public.shares enable row level security;

-- Owners can read their own share rows (needed for getShareIdFor* / refresh).
-- Public read goes through get_share() instead of a table policy.
drop policy if exists "shares: public read" on public.shares;
drop policy if exists "shares: select own" on public.shares;
create policy "shares: select own"
  on public.shares for select
  using (auth.uid() = user_id);

revoke select on public.shares from anon;

-- Anonymous slug lookup: returns only the payload, only for an exact id match.
-- No enumeration (must know the 96-bit slug), no user_id / graph_id leakage.
-- NOTE: The DB linter (0028/0029) flags this as an anon-executable SECURITY
-- DEFINER function. That is INTENTIONAL and required: anonymous visitors must
-- resolve a share link without a session, and it must bypass the shares RLS
-- (which is otherwise owner-only). It's safe because it takes an exact,
-- unguessable id and returns nothing but that row's payload. Leave as-is.
create or replace function public.get_share(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select payload from public.shares where id = p_id;
$$;

revoke execute on function public.get_share(text) from public;
grant execute on function public.get_share(text) to anon, authenticated;

drop policy if exists "shares: insert own (pro)" on public.shares;
create policy "shares: insert own (pro)"
  on public.shares for insert
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "shares: update own (pro)" on public.shares;
create policy "shares: update own (pro)"
  on public.shares for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "shares: delete own" on public.shares;
create policy "shares: delete own"
  on public.shares for delete
  using (auth.uid() = user_id);

-- Deleting shared content must take its public link with it. The client already
-- prunes these in refreshShares() during sync, but that pass is best-effort and
-- its failures are swallowed, which would leave a "deleted" diagram readable by
-- anyone still holding the slug. Doing it here makes the revoke happen the
-- moment the deletion reaches the server, whichever client sent it.
--
-- Note this covers directly shared rows only. A graph deleted out of a SHARED
-- PROJECT still needs the client to re-render that project's payload, since the
-- payload is a snapshot the database can't rebuild.
-- Covers a hard DELETE as well as the soft delete: RLS lets an owner delete the
-- row outright, and shares deliberately carry no foreign key to graphs (the
-- payload is a self-contained snapshot, so a diagram can be shared before sync
-- has pushed its row). Without the DELETE branch, hard-deleting shared content
-- leaves its public slug resolving forever.
create or replace function public.purge_shares_for_deleted_content()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
  owner_id  uuid;
begin
  if tg_op = 'DELETE' then
    target_id := old.id;
    owner_id  := old.user_id;
  elsif new.deleted and not coalesce(old.deleted, false) then
    -- On INSERT, old is NULL here (not unassigned), so coalesce is safe.
    target_id := new.id;
    owner_id  := new.user_id;
  else
    return null;
  end if;

  if tg_table_name = 'graphs' then
    delete from public.shares
    where user_id = owner_id and kind = 'graph' and graph_id = target_id;
  else
    delete from public.shares
    where user_id = owner_id and kind = 'project' and project_id = target_id;
  end if;
  return null;
end;
$$;

revoke execute on function public.purge_shares_for_deleted_content() from public, anon, authenticated;

drop trigger if exists graphs_purge_shares_on_delete on public.graphs;
create trigger graphs_purge_shares_on_delete
  after insert or update of deleted or delete on public.graphs
  for each row execute function public.purge_shares_for_deleted_content();

drop trigger if exists projects_purge_shares_on_delete on public.projects;
create trigger projects_purge_shares_on_delete
  after insert or update of deleted or delete on public.projects
  for each row execute function public.purge_shares_for_deleted_content();

-- ----------------------------------------------------------------------------
-- Last-write-wins, enforced by the database
-- ----------------------------------------------------------------------------
-- The client resolves conflicts by reading every remote row, comparing
-- last_modified, and upserting whatever it decided is newer. That comparison is
-- only valid at the instant of the read: two devices (or two tabs, or a
-- debounced sync overlapping a focus sync) both read the same baseline, and the
-- slower push lands last, overwriting a newer diagram with older content. The
-- read and the write are not atomic and no amount of client-side care makes
-- them so.
--
-- Doing the comparison inside the write itself closes the window. Returning
-- null from a BEFORE UPDATE trigger skips that row's update and leaves the
-- stored row intact, so a stale push is dropped rather than rejected: the
-- pushing client is not carrying newer data, it just no longer has anything to
-- contribute, and failing its whole batch would be worse.
--
-- Equal timestamps still write, which keeps re-pushing the same row idempotent
-- and lets a tombstone (whose timestamp is the delete's, and is only ever
-- queued when it is >= the remote row's) win against the row it deletes.
create or replace function public.reject_stale_write()
returns trigger
language plpgsql
as $$
begin
  if new.last_modified < old.last_modified then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists graphs_reject_stale_write on public.graphs;
create trigger graphs_reject_stale_write
  before update on public.graphs
  for each row execute function public.reject_stale_write();

drop trigger if exists projects_reject_stale_write on public.projects;
create trigger projects_reject_stale_write
  before update on public.projects
  for each row execute function public.reject_stale_write();

-- ----------------------------------------------------------------------------
-- templates — user's custom component templates (synced)
-- ----------------------------------------------------------------------------
create table if not exists public.templates (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  name          text not null default '',
  description   text not null default '',
  category      text not null default 'custom',
  data          jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  last_modified bigint not null default 0
);

create index if not exists templates_user_idx on public.templates (user_id);

alter table public.templates enable row level security;

drop policy if exists "templates: select own" on public.templates;
create policy "templates: select own"
  on public.templates for select
  using (auth.uid() = user_id);

drop policy if exists "templates: insert own (pro)" on public.templates;
create policy "templates: insert own (pro)"
  on public.templates for insert
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "templates: update own (pro)" on public.templates;
create policy "templates: update own (pro)"
  on public.templates for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and public.is_pro(auth.uid()));

drop policy if exists "templates: delete own" on public.templates;
create policy "templates: delete own"
  on public.templates for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- ai_usage — hosted AI metering. Written only by the server (service role)
-- through the atomic functions below. Users can read their own row.
-- ----------------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_id    uuid not null references auth.users (id) on delete cascade,
  month      text not null, -- 'YYYY-MM' (UTC)
  count      integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

alter table public.ai_usage enable row level security;

drop policy if exists "ai_usage: select own" on public.ai_usage;
create policy "ai_usage: select own"
  on public.ai_usage for select
  using (auth.uid() = user_id);

-- Atomically increment usage if under the limit. Returns the new count, or
-- -1 when the limit has been reached (row unchanged).
create or replace function public.increment_ai_usage(p_user uuid, p_month text, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  -- A non-positive limit means "no generations allowed". Without this the very
  -- first call each month would still succeed, because the limit is only
  -- checked on the conflict path below.
  if p_limit <= 0 then
    return -1;
  end if;

  insert into public.ai_usage (user_id, month, count)
  values (p_user, p_month, 1)
  on conflict (user_id, month) do update
    set count = ai_usage.count + 1,
        updated_at = now()
    where ai_usage.count < p_limit
  returning count into new_count;

  if new_count is null then
    return -1;
  end if;
  return new_count;
end;
$$;

-- Refund one generation (used when the upstream AI call fails after metering).
create or replace function public.refund_ai_usage(p_user uuid, p_month text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.ai_usage
  set count = greatest(count - 1, 0),
      updated_at = now()
  where user_id = p_user and month = p_month;
$$;

-- These are only ever called with the service role key.
revoke execute on function public.increment_ai_usage(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.refund_ai_usage(uuid, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- feedback — bug reports and suggestions from the in-app feedback form.
-- Written only by /api/feedback (service role), read only by the operator in
-- the Supabase dashboard. RLS is on with NO policies, so the publishable key
-- (anon / authenticated) can neither read nor write it.
--
-- Self-contained: on an existing database this section can be run on its own.
--
-- Privacy and retention (keep in step with the Privacy Policy):
--   * Technical details and the diagram are present only if the sender ticked
--     the matching box in the form.
--   * ip_hash is an HMAC of the sender's IP (IPv6: its /64 network), keyed
--     with the server secret and the UTC date, never the IP itself. Used only
--     for rate limiting, and cleared about a day later by prune_feedback().
--   * Rows are deleted 12 months after submission by prune_feedback().
--   * prune_feedback() runs every hour via pg_cron (scheduled below), inside
--     every submission, and from the DB keepalive workflow as a fallback.
--   * Deleting an account unlinks its feedback (user_id set null) rather than
--     deleting it; the message itself stays until the 12 months are up.
--
-- Rows are only ever added by submit_feedback(), which applies the rate
-- limits and storage budgets atomically.
-- ----------------------------------------------------------------------------
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('bug', 'idea', 'other')),
  message     text not null check (char_length(message) between 1 and 4000),
  -- Optional, only if the sender wants a reply.
  email       text check (email is null or char_length(email) <= 254),
  user_id     uuid references auth.users (id) on delete set null,
  page        text check (page is null or char_length(page) <= 200),
  app_version text check (app_version is null or char_length(app_version) <= 32),
  user_agent  text check (user_agent is null or char_length(user_agent) <= 512),
  screen      text check (screen is null or char_length(screen) <= 64),
  diagram     jsonb check (diagram is null or jsonb_typeof(diagram) = 'object'),
  ip_hash     text,
  -- Approximate bytes this row stores, counted against the storage budgets.
  size_bytes  integer not null default 0,
  -- Free-form triage state for the operator, e.g. new / read / fixed / spam.
  status      text not null default 'new'
);

-- For a table created before size_bytes existed.
alter table public.feedback add column if not exists size_bytes integer not null default 0;

create index if not exists feedback_created_idx on public.feedback (created_at desc);
create index if not exists feedback_ip_hash_idx
  on public.feedback (ip_hash, created_at) where ip_hash is not null;
create index if not exists feedback_user_idx on public.feedback (user_id);

alter table public.feedback enable row level security;
-- Belt and braces on top of RLS: the client roles get no table privileges.
revoke all on public.feedback from anon, authenticated;

create or replace function public.prune_feedback()
returns void
language sql
security invoker
set search_path = public
as $$
  delete from public.feedback where created_at < now() - interval '12 months';
  update public.feedback set ip_hash = null
  where ip_hash is not null and created_at < now() - interval '1 day';
$$;

revoke execute on function public.prune_feedback() from public, anon, authenticated;
grant execute on function public.prune_feedback() to service_role;

-- The only way /api/feedback stores feedback. Every limit is checked and the
-- row inserted in one transaction under one advisory lock, so concurrent
-- requests cannot all read the same counts and all get in. Feedback is rare
-- (a few dozen an hour at most), so serialising it costs nothing.
--
-- The sender is the account when p_user_id is given, otherwise the network
-- among anonymous rows: p_sender_ip_hashes holds today's and yesterday's hash
-- of it, because the hash changes at midnight UTC and the windows here are
-- rolling. The limits come from api/feedback.ts, where they are defined.
--
-- Returns 'ok' when stored, or which limit refused it: 'sender' (per-sender
-- count per hour or bytes per day), 'global' (everyone, per hour) or 'storage'
-- (bytes per day from everyone, or the whole table's budget, which keeps junk
-- from filling the database).
create or replace function public.submit_feedback(
  p_kind                text,
  p_message             text,
  p_email               text,
  p_user_id             uuid,
  p_page                text,
  p_app_version         text,
  p_user_agent          text,
  p_screen              text,
  p_diagram             jsonb,
  p_ip_hash             text,
  p_sender_ip_hashes    text[],
  p_sender_hourly_limit integer,
  p_global_hourly_limit integer,
  p_sender_daily_bytes  bigint,
  p_global_daily_bytes  bigint,
  p_total_bytes         bigint
)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_size         integer;
  v_sender_count integer;
  v_sender_bytes bigint;
  v_global_count integer;
  v_global_bytes bigint;
  v_total_bytes  bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('public.submit_feedback', 0));

  -- Retention first, so expired rows never count against the budgets.
  perform public.prune_feedback();

  v_size := octet_length(p_message)
    + coalesce(octet_length(p_email), 0)
    + coalesce(octet_length(p_page), 0)
    + coalesce(octet_length(p_app_version), 0)
    + coalesce(octet_length(p_user_agent), 0)
    + coalesce(octet_length(p_screen), 0)
    + coalesce(octet_length(p_diagram::text), 0);

  if p_user_id is not null then
    select count(*) filter (where created_at > now() - interval '1 hour'),
           coalesce(sum(size_bytes), 0)
      into v_sender_count, v_sender_bytes
    from public.feedback
    where user_id = p_user_id and created_at > now() - interval '1 day';
  else
    select count(*) filter (where created_at > now() - interval '1 hour'),
           coalesce(sum(size_bytes), 0)
      into v_sender_count, v_sender_bytes
    from public.feedback
    where user_id is null
      and ip_hash = any (coalesce(p_sender_ip_hashes, array[p_ip_hash]))
      and created_at > now() - interval '1 day';
  end if;

  select count(*) filter (where created_at > now() - interval '1 hour'),
         coalesce(sum(size_bytes), 0)
    into v_global_count, v_global_bytes
  from public.feedback
  where created_at > now() - interval '1 day';

  select coalesce(sum(size_bytes), 0) into v_total_bytes from public.feedback;

  if v_sender_count >= p_sender_hourly_limit
     or v_sender_bytes + v_size > p_sender_daily_bytes then
    return 'sender';
  end if;
  if v_global_count >= p_global_hourly_limit then
    return 'global';
  end if;
  if v_global_bytes + v_size > p_global_daily_bytes
     or v_total_bytes + v_size > p_total_bytes then
    return 'storage';
  end if;

  insert into public.feedback
    (kind, message, email, user_id, page, app_version, user_agent, screen, diagram, ip_hash, size_bytes)
  values
    (p_kind, p_message, p_email, p_user_id, p_page, p_app_version, p_user_agent, p_screen, p_diagram, p_ip_hash, v_size);
  return 'ok';
end;
$$;

revoke execute on function public.submit_feedback(text, text, text, uuid, text, text, text, text, jsonb, text, text[], integer, integer, bigint, bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.submit_feedback(text, text, text, uuid, text, text, text, text, jsonb, text, text[], integer, integer, bigint, bigint, bigint)
  to service_role;

-- Run retention every hour inside the database, so IP hashes are cleared
-- about a day after a submission and old feedback is deleted on time even
-- when nobody submits and no GitHub workflow runs. pg_cron is available on
-- every Supabase project; scheduling the same job name again updates it, so
-- this is safe to re-run. If pg_cron cannot be used this only warns, and
-- retention then depends on submissions and the DB keepalive workflow.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('prune-feedback', '17 * * * *', 'select public.prune_feedback()');
exception when others then
  raise warning 'Could not schedule prune-feedback with pg_cron (%). Feedback retention will run only on each submission and from the DB keepalive workflow.', sqlerrm;
end;
$$;
