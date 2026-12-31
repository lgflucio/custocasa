-- Uma conta (e-mail) = uma casa, e criar casa exige um "código de liberação".
-- Rode no SQL Editor do Supabase. Troque TROQUE-ESTE-CODIGO pelo código que só você distribui
-- (para mudar depois: update push_config set valor = 'novo' where chave = 'codigo_liberacao';).

create unique index if not exists membros_um_por_usuario on membros(user_id);

insert into push_config (chave, valor) values ('codigo_liberacao', 'TROQUE-ESTE-CODIGO') on conflict (chave) do nothing;

drop function if exists criar_casa(text);
create or replace function criar_casa(nome_casa text, codigo_liberacao text) returns casas
language plpgsql security definer set search_path = public as $$
declare nova casas; esperado text;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if exists (select 1 from membros where user_id = auth.uid()) then raise exception 'Este e-mail já pertence a uma casa.'; end if;
  select valor into esperado from push_config where chave = 'codigo_liberacao';
  if esperado is null or lower(trim(coalesce(codigo_liberacao, ''))) <> lower(esperado) then raise exception 'Código de liberação inválido.'; end if;
  insert into casas (nome) values (coalesce(nullif(trim(nome_casa), ''), 'Nossa casa')) returning * into nova;
  insert into membros (casa_id, user_id) values (nova.id, auth.uid());
  return nova;
end $$;

create or replace function entrar_na_casa(cod text) returns casas
language plpgsql security definer set search_path = public as $$
declare alvo casas;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  select * into alvo from casas where codigo = lower(trim(cod));
  if alvo.id is null then raise exception 'código inválido'; end if;
  if exists (select 1 from membros where user_id = auth.uid() and casa_id <> alvo.id) then raise exception 'Este e-mail já pertence a outra casa.'; end if;
  insert into membros (casa_id, user_id) values (alvo.id, auth.uid()) on conflict do nothing;
  return alvo;
end $$;

revoke all on function criar_casa(text, text), entrar_na_casa(text) from public, anon;
grant execute on function criar_casa(text, text), entrar_na_casa(text) to authenticated;
