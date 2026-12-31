-- Horário do aviso por aparelho. Rode uma vez no SQL Editor do Supabase (depois de avisos.sql).
alter table push_subs add column if not exists hora smallint not null default 8 check (hora between 0 and 23);

-- O agendador agora roda a cada hora (minuto 0); a função envia só para quem escolheu aquela hora (Brasília).
select cron.schedule(
  'avisos-diarios',
  '0 * * * *',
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
