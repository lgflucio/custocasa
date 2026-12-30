-- CustoCasa: Contas do mês, Entradas e Cartões de crédito.
-- Rode UMA vez no Supabase (SQL Editor > New query > Run). Pode rodar de novo sem problema.
-- Só cria tabelas novas; não altera nada do que já existe.

create table if not exists contas (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  nome text not null,
  previsto numeric not null check (previsto >= 0),
  vencimento date not null,
  categoria text not null,
  debito_auto boolean not null default false,
  pago boolean not null default false,
  valor_pago numeric,
  pago_em date,
  fixa_id text,
  mes text,
  unique (fixa_id, mes)
);
create index if not exists contas_casa_venc on contas (casa_id, vencimento);

create table if not exists entradas (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  descricao text not null,
  valor numeric not null check (valor > 0),
  data date not null
);

create table if not exists cartoes (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  nome text not null,
  final text,
  limite numeric not null default 0,
  fechamento int not null check (fechamento between 1 and 31),
  vencimento int not null check (vencimento between 1 and 31),
  cor text not null default '#7c3aed'
);

create table if not exists compras_cartao (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  cartao_id text not null references cartoes(id) on delete cascade,
  descricao text not null,
  valor numeric not null check (valor > 0),
  parcelas int not null default 1 check (parcelas between 1 and 60),
  data date not null,
  categoria text not null,
  recorrente boolean not null default false
);
create index if not exists compras_cartao_cartao on compras_cartao (cartao_id);

alter table contas enable row level security;
alter table entradas enable row level security;
alter table cartoes enable row level security;
alter table compras_cartao enable row level security;

drop policy if exists contas_all on contas;
create policy contas_all on contas for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));
drop policy if exists entradas_all on entradas;
create policy entradas_all on entradas for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));
drop policy if exists cartoes_all on cartoes;
create policy cartoes_all on cartoes for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));
drop policy if exists compras_cartao_all on compras_cartao;
create policy compras_cartao_all on compras_cartao for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));

-- Atualização em tempo real entre os celulares (ignora se já estiver ligado)
do $$ begin
  begin alter publication supabase_realtime add table contas; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table entradas; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table cartoes; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table compras_cartao; exception when duplicate_object then null; end;
end $$;
