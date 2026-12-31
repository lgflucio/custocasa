-- Avisos diários de contas (notificação push). Rode uma vez no SQL Editor do Supabase.
-- Depois, publique a função "avisos-diarios" (veja o README).

-- Aparelhos inscritos para receber avisos (um por celular/navegador)
create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references casas(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado timestamptz not null default now()
);
alter table push_subs enable row level security;
drop policy if exists push_subs_dono on push_subs;
create policy push_subs_dono on push_subs for all
  using (eh_membro(casa_id) and user_id = auth.uid())
  with check (eh_membro(casa_id) and user_id = auth.uid());

-- Configuração interna (chaves de envio e senha do agendador). Sem política: só a função do servidor lê.
create table if not exists push_config (
  chave text primary key,
  valor text not null
);
alter table push_config enable row level security;
insert into push_config (chave, valor) values ('cron_token', gen_random_uuid()::text) on conflict (chave) do nothing;

-- Agendamento: todo dia às 11:00 UTC (08:00 em Brasília) chama a função que envia os avisos
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'avisos-diarios',
  '0 11 * * *',
  $$
  select net.http_post(
    url := 'https://wgtcqdkprrtyjwbtilqd.supabase.co/functions/v1/avisos-diarios',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer sb_publishable_VU_U161Du2Wv-aAYPYX6Aw_BR-hMekC',
      'apikey', 'sb_publishable_VU_U161Du2Wv-aAYPYX6Aw_BR-hMekC',
      'x-cron-token', (select valor from push_config where chave = 'cron_token')
    ),
    body := jsonb_build_object('acao', 'enviar')
  );
  $$
);
