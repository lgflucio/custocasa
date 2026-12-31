-- Minutos do horário do aviso. Rode uma vez no SQL Editor do Supabase (depois de avisos_hora.sql).
alter table push_subs add column if not exists minuto smallint not null default 0 check (minuto between 0 and 59);

-- O agendador agora roda a cada 5 minutos; a função envia para quem escolheu aquela hora:minuto (Brasília).
select cron.schedule(
  'avisos-diarios',
  '*/5 * * * *',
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
