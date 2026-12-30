-- CustoCasa: rode este arquivo inteiro uma vez no Supabase (SQL Editor > New query > Run).

create table if not exists casas (
  id uuid primary key default gen_random_uuid(),
  nome text not null default 'Nossa casa',
  codigo text not null unique default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  orcamento numeric not null default 0,
  criada_em timestamptz not null default now()
);

create table if not exists membros (
  casa_id uuid not null references casas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (casa_id, user_id)
);

create table if not exists despesas (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  descricao text not null,
  valor numeric not null check (valor > 0),
  categoria text not null,
  data date not null,
  fixa boolean not null default false,
  fixa_id text,
  mes text,
  criado_por uuid default auth.uid(),
  unique (fixa_id, mes)
);
create index if not exists despesas_casa_data on despesas (casa_id, data);

create table if not exists fixas (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  descricao text not null,
  valor numeric not null check (valor > 0),
  categoria text not null,
  dia int not null check (dia between 1 and 31)
);

-- Função auxiliar: o usuário logado pertence a esta casa?
create or replace function eh_membro(casa uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from membros where casa_id = casa and user_id = auth.uid());
$$;

alter table casas enable row level security;
alter table membros enable row level security;
alter table despesas enable row level security;
alter table fixas enable row level security;

drop policy if exists casas_select on casas;
drop policy if exists casas_update on casas;
create policy casas_select on casas for select using (eh_membro(id));
create policy casas_update on casas for update using (eh_membro(id));

drop policy if exists membros_select on membros;
create policy membros_select on membros for select using (eh_membro(casa_id));

drop policy if exists despesas_all on despesas;
create policy despesas_all on despesas for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));

drop policy if exists fixas_all on fixas;
create policy fixas_all on fixas for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));

-- Criar uma casa nova (o criador vira membro)
create or replace function criar_casa(nome_casa text) returns casas
language plpgsql security definer set search_path = public as $$
declare nova casas;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  insert into casas (nome) values (coalesce(nullif(trim(nome_casa), ''), 'Nossa casa')) returning * into nova;
  insert into membros (casa_id, user_id) values (nova.id, auth.uid());
  return nova;
end $$;

-- Entrar numa casa existente usando o código de convite
create or replace function entrar_na_casa(cod text) returns casas
language plpgsql security definer set search_path = public as $$
declare alvo casas;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  select * into alvo from casas where codigo = lower(trim(cod));
  if alvo.id is null then raise exception 'código inválido'; end if;
  insert into membros (casa_id, user_id) values (alvo.id, auth.uid()) on conflict do nothing;
  return alvo;
end $$;

revoke all on function criar_casa(text), entrar_na_casa(text) from public, anon;
grant execute on function criar_casa(text), entrar_na_casa(text) to authenticated;

-- Atualização em tempo real entre os dois celulares
alter publication supabase_realtime add table despesas;
alter publication supabase_realtime add table fixas;
alter publication supabase_realtime add table casas;
