import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Cartao, Compra, Conta, Dados, Despesa, Entrada, Fixa, Meta, Mov } from './core';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Sem as chaves do Supabase o app funciona só neste aparelho (modo local).
// (EXPO_PUBLIC_MODO_LOCAL=1 força o modo local mesmo com chaves, útil para testar sem tocar no banco)
export const NUVEM = !!(URL && KEY) && process.env.EXPO_PUBLIC_MODO_LOCAL !== '1';

export const supabase = NUVEM
  ? createClient(URL!, KEY!, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;

export interface Backend {
  carregar(): Promise<Dados>;
  addDespesa(d: Despesa): Promise<void>;
  updDespesa(d: Despesa): Promise<void>;
  delDespesa(id: string): Promise<void>;
  setOrcamento(v: number): Promise<void>;
  addFixa(f: Fixa): Promise<void>;
  delFixa(id: string): Promise<void>;
  addMeta(m: Meta): Promise<void>;
  delMeta(id: string): Promise<void>;
  addMov(m: Mov): Promise<void>;
  delMov(id: string): Promise<void>;
  addConta(c: Conta): Promise<void>;
  updConta(c: Conta): Promise<void>;
  delConta(id: string): Promise<void>;
  gerarConta(c: Conta, mes: string): Promise<void>; // idempotente
  addEntrada(e: Entrada): Promise<void>;
  updEntrada(e: Entrada): Promise<void>;
  delEntrada(id: string): Promise<void>;
  addCartao(c: Cartao): Promise<void>;
  updCartao(c: Cartao): Promise<void>;
  delCartao(id: string): Promise<void>;
  addCompra(c: Compra): Promise<void>;
  updCompra(c: Compra): Promise<void>;
  delCompra(id: string): Promise<void>;
  gerarFixa(d: Despesa, mes: string): Promise<void>; // idempotente
  assinar?(aoMudar: () => void): () => void;
}

// ---------- modo local (somente este aparelho) ----------
const LKEY = 'custocasa:v2';
const VAZIO: Dados = {
  despesas: [], fixas: [], orcamento: 0, metas: [], movs: [], metasOk: true,
  contas: [], entradas: [], cartoes: [], compras: [], pessoalOk: true,
};
export function backendLocal(): Backend {
  let cache: Dados | null = null;
  const ler = async (): Promise<Dados> => {
    if (cache) return cache;
    try {
      const raw = (await AsyncStorage.getItem(LKEY)) ?? (await AsyncStorage.getItem('custocasa:v1'));
      cache = { ...VAZIO, ...(raw ? JSON.parse(raw) : {}), metasOk: true, pessoalOk: true };
    } catch {
      cache = { ...VAZIO, metasOk: true, pessoalOk: true };
    }
    return cache!;
  };
  const gravar = async (d: Dados) => {
    cache = d;
    await AsyncStorage.setItem(LKEY, JSON.stringify(d));
  };
  return {
    carregar: ler,
    async addDespesa(d) {
      const c = await ler();
      await gravar({ ...c, despesas: [...c.despesas, d] });
    },
    async updDespesa(d) {
      const c = await ler();
      await gravar({ ...c, despesas: c.despesas.map((x) => (x.id === d.id ? d : x)) });
    },
    async delDespesa(id) {
      const c = await ler();
      await gravar({ ...c, despesas: c.despesas.filter((x) => x.id !== id) });
    },
    async setOrcamento(v) {
      const c = await ler();
      await gravar({ ...c, orcamento: v });
    },
    async addFixa(f) {
      const c = await ler();
      await gravar({ ...c, fixas: [...c.fixas, f] });
    },
    async delFixa(id) {
      const c = await ler();
      await gravar({ ...c, fixas: c.fixas.filter((x) => x.id !== id) });
    },
    async addMeta(m) {
      const c = await ler();
      await gravar({ ...c, metas: [...c.metas, m] });
    },
    async delMeta(id) {
      const c = await ler();
      await gravar({ ...c, metas: c.metas.filter((x) => x.id !== id), movs: c.movs.filter((x) => x.metaId !== id) });
    },
    async addMov(m) {
      const c = await ler();
      await gravar({ ...c, movs: [...c.movs, m] });
    },
    async delMov(id) {
      const c = await ler();
      await gravar({ ...c, movs: c.movs.filter((x) => x.id !== id) });
    },
    async addConta(x) {
      const c = await ler();
      await gravar({ ...c, contas: [...c.contas, x] });
    },
    async updConta(x) {
      const c = await ler();
      await gravar({ ...c, contas: c.contas.map((y) => (y.id === x.id ? x : y)) });
    },
    async delConta(id) {
      const c = await ler();
      await gravar({ ...c, contas: c.contas.filter((y) => y.id !== id) });
    },
    async gerarConta(x, mes) {
      const c = await ler();
      if (c.contas.some((y) => y.fixaId === x.fixaId && y.vencimento.startsWith(mes))) return;
      await gravar({ ...c, contas: [...c.contas, x] });
    },
    async addEntrada(x) {
      const c = await ler();
      await gravar({ ...c, entradas: [...c.entradas, x] });
    },
    async updEntrada(x) {
      const c = await ler();
      await gravar({ ...c, entradas: c.entradas.map((y) => (y.id === x.id ? x : y)) });
    },
    async delEntrada(id) {
      const c = await ler();
      await gravar({ ...c, entradas: c.entradas.filter((y) => y.id !== id) });
    },
    async addCartao(x) {
      const c = await ler();
      await gravar({ ...c, cartoes: [...c.cartoes, x] });
    },
    async updCartao(x) {
      const c = await ler();
      await gravar({ ...c, cartoes: c.cartoes.map((y) => (y.id === x.id ? x : y)) });
    },
    async delCartao(id) {
      const c = await ler();
      await gravar({ ...c, cartoes: c.cartoes.filter((y) => y.id !== id), compras: c.compras.filter((y) => y.cartaoId !== id) });
    },
    async addCompra(x) {
      const c = await ler();
      await gravar({ ...c, compras: [...c.compras, x] });
    },
    async updCompra(x) {
      const c = await ler();
      await gravar({ ...c, compras: c.compras.map((y) => (y.id === x.id ? x : y)) });
    },
    async delCompra(id) {
      const c = await ler();
      await gravar({ ...c, compras: c.compras.filter((y) => y.id !== id) });
    },
    async gerarFixa(d, mes) {
      const c = await ler();
      if (c.despesas.some((x) => x.fixaId === d.fixaId && x.data.startsWith(mes))) return;
      await gravar({ ...c, despesas: [...c.despesas, d] });
    },
  };
}

// ---------- modo nuvem (Supabase, compartilhado) ----------
const falha = (e: { message: string } | null) => {
  if (e) throw new Error(e.message);
};

const linhaConta = (x: Conta, casaId: string) => ({
  id: x.id, casa_id: casaId, nome: x.nome, previsto: x.previsto, vencimento: x.vencimento, categoria: x.categoria,
  debito_auto: x.debitoAuto, pago: x.pago, valor_pago: x.valorPago ?? null, pago_em: x.pagoEm ?? null, fixa_id: x.fixaId ?? null,
});

export function backendNuvem(casaId: string): Backend {
  const sb = supabase!;
  return {
    async carregar() {
      const [c, d, f, mt, mv, ct, en, ca, cp] = await Promise.all([
        sb.from('casas').select('orcamento').eq('id', casaId).single(),
        sb.from('despesas').select('*').eq('casa_id', casaId),
        sb.from('fixas').select('*').eq('casa_id', casaId),
        sb.from('metas').select('*').eq('casa_id', casaId),
        sb.from('movimentos_meta').select('*').eq('casa_id', casaId),
        sb.from('contas').select('*').eq('casa_id', casaId),
        sb.from('entradas').select('*').eq('casa_id', casaId),
        sb.from('cartoes').select('*').eq('casa_id', casaId),
        sb.from('compras_cartao').select('*').eq('casa_id', casaId),
      ]);
      const pessoalOk = !ct.error && !en.error && !ca.error && !cp.error;
      falha(c.error);
      falha(d.error);
      falha(f.error);
      // Se as tabelas das caixinhas ainda não existem, o app segue funcionando sem elas.
      const metasOk = !mt.error && !mv.error;
      return {
        pessoalOk,
        contas: (ct.data ?? []).map((r) => ({
          id: r.id, nome: r.nome, previsto: Number(r.previsto), vencimento: r.vencimento, categoria: r.categoria,
          debitoAuto: r.debito_auto, pago: r.pago, valorPago: r.valor_pago == null ? undefined : Number(r.valor_pago),
          pagoEm: r.pago_em ?? undefined, fixaId: r.fixa_id ?? undefined,
        })),
        entradas: (en.data ?? []).map((r) => ({ id: r.id, descricao: r.descricao, valor: Number(r.valor), data: r.data })),
        cartoes: (ca.data ?? []).map((r) => ({
          id: r.id, nome: r.nome, final: r.final ?? undefined, limite: Number(r.limite),
          fechamento: r.fechamento, vencimento: r.vencimento, cor: r.cor,
        })),
        compras: (cp.data ?? []).map((r) => ({
          id: r.id, cartaoId: r.cartao_id, descricao: r.descricao, valor: Number(r.valor), parcelas: r.parcelas,
          data: r.data, categoria: r.categoria, recorrente: r.recorrente,
        })),
        metasOk,
        metas: (mt.data ?? []).map((r) => ({ id: r.id, nome: r.nome, emoji: r.emoji, alvo: Number(r.alvo), prazo: r.prazo ?? undefined })),
        movs: (mv.data ?? []).map((r) => ({ id: r.id, metaId: r.meta_id, valor: Number(r.valor), data: r.data })),
        orcamento: Number(c.data!.orcamento),
        despesas: (d.data ?? []).map((r) => ({
          id: r.id,
          descricao: r.descricao,
          valor: Number(r.valor),
          categoria: r.categoria,
          data: r.data,
          fixa: r.fixa,
          fixaId: r.fixa_id ?? undefined,
        })),
        fixas: (f.data ?? []).map((r) => ({
          id: r.id,
          descricao: r.descricao,
          valor: Number(r.valor),
          categoria: r.categoria,
          dia: r.dia,
        })),
      };
    },
    async addDespesa(d) {
      const { error } = await sb.from('despesas').insert({
        id: d.id, casa_id: casaId, descricao: d.descricao, valor: d.valor, categoria: d.categoria, data: d.data, fixa: d.fixa,
      });
      falha(error);
    },
    async updDespesa(d) {
      falha(
        (await sb.from('despesas').update({ descricao: d.descricao, valor: d.valor, categoria: d.categoria, data: d.data, fixa: d.fixa }).eq('id', d.id)).error
      );
    },
    async delDespesa(id) {
      falha((await sb.from('despesas').delete().eq('id', id)).error);
    },
    async setOrcamento(v) {
      falha((await sb.from('casas').update({ orcamento: v }).eq('id', casaId)).error);
    },
    async addFixa(f) {
      const { error } = await sb.from('fixas').insert({
        id: f.id, casa_id: casaId, descricao: f.descricao, valor: f.valor, categoria: f.categoria, dia: f.dia,
      });
      falha(error);
    },
    async delFixa(id) {
      falha((await sb.from('fixas').delete().eq('id', id)).error);
    },
    async addMeta(m) {
      const { error } = await sb.from('metas').insert({ id: m.id, casa_id: casaId, nome: m.nome, emoji: m.emoji, alvo: m.alvo, prazo: m.prazo ?? null });
      falha(error);
    },
    async delMeta(id) {
      falha((await sb.from('metas').delete().eq('id', id)).error);
    },
    async addMov(m) {
      const { error } = await sb.from('movimentos_meta').insert({ id: m.id, casa_id: casaId, meta_id: m.metaId, valor: m.valor, data: m.data });
      falha(error);
    },
    async delMov(id) {
      falha((await sb.from('movimentos_meta').delete().eq('id', id)).error);
    },
    async addConta(x) {
      falha((await sb.from('contas').insert(linhaConta(x, casaId))).error);
    },
    async updConta(x) {
      falha((await sb.from('contas').update(linhaConta(x, casaId)).eq('id', x.id)).error);
    },
    async delConta(id) {
      falha((await sb.from('contas').delete().eq('id', id)).error);
    },
    async gerarConta(x, mes) {
      // (fixa_id, mes) é único: se o outro celular já gerou, o banco ignora este.
      const { error } = await sb.from('contas').upsert({ ...linhaConta(x, casaId), mes }, { onConflict: 'fixa_id,mes', ignoreDuplicates: true });
      falha(error);
    },
    async addEntrada(x) {
      falha((await sb.from('entradas').insert({ id: x.id, casa_id: casaId, descricao: x.descricao, valor: x.valor, data: x.data })).error);
    },
    async updEntrada(x) {
      falha((await sb.from('entradas').update({ descricao: x.descricao, valor: x.valor, data: x.data }).eq('id', x.id)).error);
    },
    async delEntrada(id) {
      falha((await sb.from('entradas').delete().eq('id', id)).error);
    },
    async addCartao(x) {
      falha(
        (await sb.from('cartoes').insert({
          id: x.id, casa_id: casaId, nome: x.nome, final: x.final ?? null, limite: x.limite,
          fechamento: x.fechamento, vencimento: x.vencimento, cor: x.cor,
        })).error
      );
    },
    async updCartao(x) {
      falha(
        (await sb.from('cartoes').update({
          nome: x.nome, final: x.final ?? null, limite: x.limite, fechamento: x.fechamento, vencimento: x.vencimento, cor: x.cor,
        }).eq('id', x.id)).error
      );
    },
    async delCartao(id) {
      falha((await sb.from('cartoes').delete().eq('id', id)).error);
    },
    async addCompra(x) {
      falha(
        (await sb.from('compras_cartao').insert({
          id: x.id, casa_id: casaId, cartao_id: x.cartaoId, descricao: x.descricao, valor: x.valor,
          parcelas: x.parcelas, data: x.data, categoria: x.categoria, recorrente: x.recorrente,
        })).error
      );
    },
    async updCompra(x) {
      falha(
        (await sb.from('compras_cartao').update({
          cartao_id: x.cartaoId, descricao: x.descricao, valor: x.valor, parcelas: x.parcelas,
          data: x.data, categoria: x.categoria, recorrente: x.recorrente,
        }).eq('id', x.id)).error
      );
    },
    async delCompra(id) {
      falha((await sb.from('compras_cartao').delete().eq('id', id)).error);
    },
    async gerarFixa(d, mes) {
      // (fixa_id, mes) é único: se o outro celular já gerou, o banco ignora este.
      const { error } = await sb.from('despesas').upsert(
        { id: d.id, casa_id: casaId, descricao: d.descricao, valor: d.valor, categoria: d.categoria, data: d.data, fixa: true, fixa_id: d.fixaId, mes },
        { onConflict: 'fixa_id,mes', ignoreDuplicates: true }
      );
      falha(error);
    },
    assinar(aoMudar) {
      const ch = sb
        .channel('casa-' + casaId)
        // Sem filtro de casa: eventos de DELETE só trazem o id da linha, então um filtro por
        // casa_id os descartaria. O RLS já limita o que cada um recebe; aqui só recarregamos.
        .on('postgres_changes', { event: '*', schema: 'public', table: 'despesas' }, aoMudar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'fixas' }, aoMudar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'casas', filter: `id=eq.${casaId}` }, aoMudar)
        .subscribe();
      // Canal separado para as caixinhas: se as tabelas ainda não existirem, não afeta o resto.
      const ch2 = sb
        .channel('metas-' + casaId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'metas' }, aoMudar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'movimentos_meta' }, aoMudar)
        .subscribe();
      const ch3 = sb
        .channel('pessoal-' + casaId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'contas' }, aoMudar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'entradas' }, aoMudar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cartoes' }, aoMudar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'compras_cartao' }, aoMudar)
        .subscribe();
      return () => {
        sb.removeChannel(ch);
        sb.removeChannel(ch2);
        sb.removeChannel(ch3);
      };
    },
  };
}

export type Casa = { id: string; nome: string; codigo: string };

export async function minhaCasa(): Promise<Casa | null> {
  const { data, error } = await supabase!.from('membros').select('casas(id,nome,codigo)').limit(1);
  falha(error);
  const c = (data?.[0] as any)?.casas;
  return c ?? null;
}

export async function criarCasa(nome: string, codigoLiberacao: string): Promise<Casa> {
  const { data, error } = await supabase!.rpc('criar_casa', { nome_casa: nome, codigo_liberacao: codigoLiberacao });
  falha(error);
  return data as Casa;
}

export async function entrarNaCasa(codigo: string): Promise<Casa> {
  const { data, error } = await supabase!.rpc('entrar_na_casa', { cod: codigo });
  falha(error);
  return data as Casa;
}
