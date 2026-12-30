-- CustoCasa: Caixinhas (metas de economia).
-- Rode UMA vez no Supabase (SQL Editor > New query > Run). Pode rodar de novo sem problema.
-- Só cria tabelas novas; não altera nada do que já existe.

create table if not exists metas (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  nome text not null,
  emoji text not null default '🎯',
  alvo numeric not null check (alvo > 0),
  prazo date
);

create table if not exists movimentos_meta (
  id text primary key,
  casa_id uuid not null references casas(id) on delete cascade,
  meta_id text not null references metas(id) on delete cascade,
  valor numeric not null check (valor <> 0), -- positivo = depósito, negativo = retirada
  data date not null,
  criado_por uuid default auth.uid()
);
create index if not exists movimentos_meta_meta on movimentos_meta (meta_id);

alter table metas enable row level security;
alter table movimentos_meta enable row level security;

drop policy if exists metas_all on metas;
create policy metas_all on metas for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));

drop policy if exists movimentos_meta_all on movimentos_meta;
create policy movimentos_meta_all on movimentos_meta for all using (eh_membro(casa_id)) with check (eh_membro(casa_id));

-- Atualização em tempo real entre os celulares (ignora se já estiver ligado)
do $$ begin
  begin alter publication supabase_realtime add table metas; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table movimentos_meta; exception when duplicate_object then null; end;
end $$;
