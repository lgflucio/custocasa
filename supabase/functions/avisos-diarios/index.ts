// Edge Function "avisos-diarios": envia, por notificação push, as contas a vencer (5 dias) e atrasadas.
//  - acao "enviar": chamada todo dia pelo agendador (pg_cron) com o x-cron-token; avisa todas as casas.
//  - acao "chave":  devolve a chave pública para o app inscrever o aparelho (gera as chaves na 1ª vez).
//  - acao "teste":  manda um aviso de teste para os aparelhos do usuário logado.
// O cálculo reaproveita src/core.ts (mesmas regras do app: faturas de cartão, recorrentes, atrasos).
import webpush from 'npm:web-push@3.6.7';
import { brl, contasAtrasadas, contasEFaturas, fixarHoje, hojeISO, isoParaBR, mesDe, projecoesDoMes } from '../../../src/core.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SITE = 'https://chipper-cendol-f694c4.netlify.app';
const DIAS_AVISO = 5;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Acesso ao banco com a chave de serviço (só dentro da função)
async function rest(caminho: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    ...init,
    headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

const bytesParaB64Url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64UrlParaBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function configuracao(): Promise<Record<string, string>> {
  const ler = async () => Object.fromEntries((await rest('push_config?select=chave,valor')).map((r: any) => [r.chave, r.valor]));
  let cfg = await ler();
  if (!cfg.vapid_public || !cfg.vapid_private) {
    const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
    const pub = new Uint8Array([4, ...b64UrlParaBytes(jwk.x!), ...b64UrlParaBytes(jwk.y!)]);
    await rest('push_config?on_conflict=chave', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify([
        { chave: 'vapid_public', valor: bytesParaB64Url(pub) },
        { chave: 'vapid_private', valor: jwk.d! },
      ]),
    });
    cfg = await ler();
  }
  return cfg;
}

async function usuario(req: Request): Promise<{ id: string } | null> {
  const r = await fetch(`${URL_BASE}/auth/v1/user`, {
    headers: { Authorization: req.headers.get('Authorization') ?? '', apikey: req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
  });
  return r.ok ? await r.json() : null;
}

const somaDias = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const nomes = (l: { nome: string; vencimento: string }[], comData: boolean) =>
  l.slice(0, 3).map((c) => (comData ? `${c.nome} (${isoParaBR(c.vencimento).slice(0, 5)})` : c.nome)).join(', ') + (l.length > 3 ? '…' : '');

async function mensagemDaCasa(casaId: string): Promise<{ title: string; body: string } | null> {
  const [contas, fixas, cartoes, compras] = await Promise.all([
    rest(`contas?select=*&casa_id=eq.${casaId}`),
    rest(`fixas?select=*&casa_id=eq.${casaId}`),
    rest(`cartoes?select=*&casa_id=eq.${casaId}`),
    rest(`compras_cartao?select=*&casa_id=eq.${casaId}`),
  ]);
  const d = {
    pessoalOk: true,
    contas: contas.map((r: any) => ({
      id: r.id, nome: r.nome, previsto: Number(r.previsto), vencimento: r.vencimento, categoria: r.categoria,
      debitoAuto: r.debito_auto, pago: r.pago, valorPago: r.valor_pago == null ? undefined : Number(r.valor_pago),
      pagoEm: r.pago_em ?? undefined, fixaId: r.fixa_id ?? undefined,
    })),
    fixas: fixas.map((r: any) => ({ id: r.id, descricao: r.descricao, valor: Number(r.valor), categoria: r.categoria, dia: r.dia })),
    cartoes: cartoes.map((r: any) => ({ id: r.id, nome: r.nome, final: r.final ?? undefined, limite: Number(r.limite), fechamento: r.fechamento, vencimento: r.vencimento, cor: r.cor })),
    compras: compras.map((r: any) => ({
      id: r.id, cartaoId: r.cartao_id, descricao: r.descricao, valor: Number(r.valor), parcelas: r.parcelas, data: r.data, categoria: r.categoria, recorrente: r.recorrente,
    })),
  };
  const hoje = hojeISO();
  const limite = somaDias(hoje, DIAS_AVISO);
  // recorrentes do mês atual que ninguém abriu o app para lançar ainda
  const pendentes = projecoesDoMes(d as any, mesDe(hoje), true);
  const atrasadas = [...contasAtrasadas(d as any), ...pendentes.filter((c) => c.vencimento < hoje)];
  const meses = Array.from(new Set([mesDe(hoje), mesDe(limite)]));
  const vencer = [...meses.flatMap((m) => contasEFaturas(d as any, m)), ...pendentes]
    .filter((c) => !c.pago && c.vencimento >= hoje && c.vencimento <= limite)
    .filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  if (!atrasadas.length && !vencer.length) return null;
  const linhas: string[] = [];
  if (atrasadas.length)
    linhas.push(`⚠️ ${atrasadas.length} atrasada${atrasadas.length > 1 ? 's' : ''} · ${brl(atrasadas.reduce((t, c) => t + c.previsto, 0))}: ${nomes(atrasadas, false)}`);
  if (vencer.length)
    linhas.push(`🔔 ${vencer.length} a vencer em até ${DIAS_AVISO} dias · ${brl(vencer.reduce((t, c) => t + c.previsto, 0))}: ${nomes(vencer, true)}`);
  return { title: 'CustoCasa · contas', body: linhas.join('\n') };
}

async function enviar(sub: any, payload: object, cfg: Record<string, string>) {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ ...payload, url: '/' }),
      { vapidDetails: { subject: SITE, publicKey: cfg.vapid_public, privateKey: cfg.vapid_private }, TTL: 60 * 60 * 12 }
    );
    return true;
  } catch (e: any) {
    // aparelho que desinstalou/revogou: remove a inscrição
    if (e?.statusCode === 404 || e?.statusCode === 410) await rest(`push_subs?id=eq.${sub.id}`, { method: 'DELETE' }).catch(() => {});
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Método inválido' }, 405);
  if (!SERVICO) return json({ erro: 'Chave de serviço indisponível na função' }, 500);
  let corpo: any = {};
  try {
    corpo = await req.json();
  } catch { /* corpo vazio */ }

  try {
    const cfg = await configuracao();

    if (corpo.acao === 'enviar') {
      if (req.headers.get('x-cron-token') !== cfg.cron_token) return json({ erro: 'Não autorizado' }, 401);
      // O agendador chama a cada hora; cada aparelho recebe na hora que escolheu (horário de Brasília, UTC−3)
      const agoraBR = new Date(Date.now() - 3 * 3600 * 1000);
      const horaBR = agoraBR.getUTCHours();
      const minBR = Math.floor(agoraBR.getUTCMinutes() / 5) * 5; // janela de 5 min (o agendador roda a cada 5)
      fixarHoje(agoraBR.toISOString().slice(0, 10));
      const subs = await rest(`push_subs?select=*&hora=eq.${corpo.hora ?? horaBR}&minuto=gte.${minBR}&minuto=lt.${minBR + 5}`);
      const porCasa = new Map<string, any[]>();
      for (const s of subs) porCasa.set(s.casa_id, [...(porCasa.get(s.casa_id) ?? []), s]);
      let enviados = 0;
      for (const [casaId, lista] of porCasa) {
        const msg = await mensagemDaCasa(casaId);
        if (!msg) continue;
        for (const s of lista) if (await enviar(s, msg, cfg)) enviados++;
      }
      return json({ ok: true, casas: porCasa.size, enviados });
    }

    const eu = await usuario(req);
    if (!eu) return json({ erro: 'Faça login para usar esta função' }, 401);

    if (corpo.acao === 'chave') return json({ chave: cfg.vapid_public });

    if (corpo.acao === 'teste') {
      const subs = await rest(`push_subs?select=*&user_id=eq.${eu.id}`);
      fixarHoje(new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10));
      let enviados = 0;
      for (const s of subs) {
        const msg = (await mensagemDaCasa(s.casa_id)) ?? { title: 'CustoCasa · contas', body: '✅ Avisos ativos. Nenhuma conta atrasada ou vencendo nos próximos 5 dias.' };
        if (await enviar(s, msg, cfg)) enviados++;
      }
      return json({ ok: true, enviados });
    }
    return json({ erro: 'Ação inválida' }, 400);
  } catch (e: any) {
    return json({ erro: String(e?.message ?? e) }, 500);
  }
});
