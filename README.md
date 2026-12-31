# CustoCasa

Controle de custos da casa para duas pessoas. Roda como site (web), como app instalável no
celular (PWA — Android e iPhone) e, opcionalmente, como APK no Android. Tudo gratuito, sem lojas.

## 1. Testar agora (modo local, sem conta)
```
npm install
npx expo start      # w = abrir na web | QR code = app Expo Go no celular
```
Sem o arquivo `.env`, os dados ficam só no aparelho.

## 2. Compartilhar com a esposa (Supabase, grátis)
1. Crie conta em https://supabase.com e um projeto novo (plano Free).
2. **SQL Editor > New query**: cole o conteúdo de `supabase/schema.sql` e clique **Run**.
3. **Authentication > Providers > Email**: desligue **Confirm email** (evita o passo do e-mail de confirmação).
4. **Project Settings > API**: copie *Project URL* e a chave *anon public*.
5. Copie `.env.example` para `.env` e cole os dois valores.
6. Abra o app: crie conta, **crie a casa** e anote o *código de convite* (engrenagem ⚙️).
   Sua esposa cria a conta dela no app e usa **Entrar com código de convite**.

Depois do `schema.sql`, rode também (uma vez cada, no mesmo SQL Editor): `supabase/caixinhas.sql` (Caixinhas) e `supabase/pessoal.sql` (Contas do mês, Entradas e Cartões de crédito).

A chave *anon* é feita para ficar no app; quem protege os dados é a regra de acesso (RLS) do `schema.sql`:
só quem pertence à casa enxerga as despesas dela.

## 3. Publicar o site (grátis) e instalar no celular
```
npx expo export --platform web      # gera a pasta dist/
```
Suba a pasta `dist` em um host gratuito, por exemplo:
- **Netlify Drop** (https://app.netlify.com/drop): arraste a pasta `dist` — pronto, ganha um link.
- Cloudflare Pages ou Vercel também servem.

Rebuild lembrando que o `.env` precisa existir **antes** do `export` (as chaves entram no site na hora do build).

Instalar no celular:
- **iPhone (Safari):** abrir o link > Compartilhar > *Adicionar à Tela de Início*.
- **Android (Chrome):** abrir o link > menu ⋮ > *Instalar app* / *Adicionar à tela inicial*.

## 4. (Opcional) APK para Android
```
npm i -g eas-cli
eas login
eas build -p android --profile preview
```
Gera um APK gratuito para instalar direto (baixe o link no celular e permita "instalar de fontes desconhecidas").
No iPhone não há equivalente gratuito: use a opção do site instalado (item 3).

## Limitações atuais
- Lembretes de vencimento aparecem dentro do app (Resumo). Notificações push no celular exigem
  publicar o app nas lojas (iOS) ou configurações extras; não incluídas.
- Cadastro/uso offline: no modo nuvem é preciso internet.

## Publicar o site (grátis) e instalar no celular

O site é publicado **automaticamente**: o Netlify está ligado ao repositório do GitHub e, a cada `git push` na branch `main`, roda `npx expo export --platform web` e publica a pasta `dist` (config em `netlify.toml`).
As variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` ficam em *Netlify → Manage → Keys and secrets* (o `.env` não sobe para o GitHub).

Para instalar no celular, abra o endereço do site:
- **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*.
- **Android (Chrome):** menu ⋮ → *Instalar app*.

## Leitura de nota fiscal com IA (opcional)

O botão "📷 Escanear nota fiscal" usa o Gemini quando a Edge Function `ler-nota` existe no Supabase; sem ela, cai no OCR do aparelho.

1. Crie uma chave grátis em https://aistudio.google.com/apikey.
2. No Supabase: Edge Functions → Deploy a new function → nome `ler-nota` → cole o conteúdo de `supabase/functions/ler-nota/index.ts`. Deixe "Verify JWT" ligado.
3. Edge Functions → Secrets → adicione `GEMINI_API_KEY` com a chave (só no Supabase, nunca no código nem no `.env` do app).
4. Opcional: secret `GEMINI_MODEL` para trocar o modelo (padrão `gemini-3.5-flash-lite`).

No plano grátis do Google, as fotos podem ser usadas para melhorar os produtos deles.

## Avisos diários de contas (notificação push)

Todo dia às 08:00 (Brasília) cada aparelho inscrito recebe uma notificação com as contas **atrasadas** e as que **vencem nos próximos 5 dias** (inclui faturas de cartão e contas recorrentes).

- No app: **Casa e conta → 🔔 Avisos de contas → Ativar avisos neste aparelho** (no iPhone, só com o app instalado na tela inicial, iOS 16.4+). Há um botão de aviso de teste.
- No Supabase (uma vez): rode `supabase/avisos.sql` no SQL Editor (cria `push_subs`, `push_config` e o agendamento `pg_cron`) e publique a função `supabase/functions/avisos-diarios` (verify JWT ligado). As chaves de envio (VAPID) são geradas pela própria função na primeira chamada e ficam em `push_config`; nada precisa ser colado em Secrets.
- A função reaproveita `src/core.ts`. Para publicar pelo painel, empacote antes: `npx esbuild supabase/functions/avisos-diarios/index.ts --bundle --format=esm --platform=neutral --external:npm:web-push@3.6.7 --outfile=deploy.js` e cole o resultado no editor da função.
- Para mudar o horário, altere o cron `0 11 * * *` (UTC) com `select cron.alter_job(...)`.

## Hospedagem no Cloudflare Pages (alternativa ao Netlify)

O plano gratuito do Netlify tem limite de créditos por deploy. O Cloudflare Pages não tem. Configuração:

- Build command: `npx expo export --platform web`
- Build output directory: `dist`
- Variáveis: `NODE_VERSION=22`, `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` (a chave publishable do Supabase).
- `public/_redirects` (app de uma página) e `public/_headers` (sw.js sem cache) já estão no repositório.

## Várias famílias no mesmo app

Cada família cria sua conta e **uma** casa; os outros membros entram com o código de convite da casa. Cada e-mail pertence a uma só casa e só vê os dados dela. Para criar uma casa é preciso o **código de liberação** (guardado em `push_config`, chave `codigo_liberacao`; veja `supabase/uma_casa.sql`). A leitura de nota por IA só funciona para quem já está numa casa.
