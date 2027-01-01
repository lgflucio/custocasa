// Painel de saúde financeira: indicadores calculados só com os dados já lançados.
// Limites de referência são regras gerais de educação financeira (não são recomendação de produto/investimento).
import { Conta, Dados, brl, catDe, contasDoMes, entradasDoMes, itensFatura, limiteUsado, guardadoNoMes, hojeISO, mesDe, mesLabel, mudaMes, saldoDe, totalMes, valorConta } from './core';

export type Nivel = 'ok' | 'atencao' | 'ruim' | 'info';
export type Indicador = { id: string; emoji: string; titulo: string; nivel: Nivel; destaque: string; texto: string; dica?: string };

export const LIMITES_PADRAO = { comprometAtencao: 0.7, comprometRuim: 0.9, poupancaMeta: 0.1, poupancaBoa: 0.2, limiteCartao: 0.8, reservaMin: 3, reservaMax: 6, alta: 0.25 };

export type Limites = typeof LIMITES_PADRAO;
// Guardados como registro 'cfg:saude' (campo categoria: "atenção|ruim|poupança|cartão|reservaMin|reservaMax", em % e meses)
export const limitesDe = (contas: Conta[]): Limites => {
  const p = contas.find((c) => c.id === 'cfg:saude')?.categoria.split('|').map(Number);
  if (!p || p.length < 6 || p.some((x) => !Number.isFinite(x))) return LIMITES_PADRAO;
  return { ...LIMITES_PADRAO, comprometAtencao: p[0] / 100, comprometRuim: p[1] / 100, poupancaMeta: p[2] / 100, limiteCartao: p[3] / 100, reservaMin: p[4], reservaMax: p[5] };
};
export const registroLimites = (l: Limites): Conta => ({
  id: 'cfg:saude',
  nome: 'Referências da saúde financeira',
  previsto: 0,
  vencimento: '2000-01-01',
  categoria: [l.comprometAtencao * 100, l.comprometRuim * 100, l.poupancaMeta * 100, l.limiteCartao * 100, l.reservaMin, l.reservaMax].map((x) => Math.round(x * 10) / 10).join('|'),
  debitoAuto: false,
  pago: true,
});

const diasNoMes = (ym: string) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
const pct = (x: number) => `${Math.round(x * 100)}%`;

// Gasto do mês por categoria (despesas avulsas + contas + itens das faturas do mês)
export function gastoPorCategoria(d: Dados, mes: string): Record<string, number> {
  const r: Record<string, number> = {};
  const soma = (cat: string, v: number) => {
    r[cat] = (r[cat] ?? 0) + v;
  };
  d.despesas.filter((x) => mesDe(x.data) === mes).forEach((x) => soma(x.categoria, x.valor));
  contasDoMes(d, mes).forEach((c) => soma(c.categoria, valorConta(c)));
  itensFatura(d, mes).forEach((i) => soma(i.compra.categoria, i.valor));
  return r;
}

export function analisarSaude(d: Dados, mes: string): { indicadores: Indicador[]; geral: Nivel; titulo: string; resumo: string } {
  const L = limitesDe(d.contas);
  const hoje = hojeISO();
  const atual = mesDe(hoje);
  const ind: Indicador[] = [];
  const entradas = entradasDoMes(d, mes);
  const saidas = totalMes(d, mes);
  const guardado = guardadoNoMes(d, mes);
  const ehAtual = mes === atual;
  const ehFuturo = mes > atual;

  // 1) Comprometimento da renda
  if (entradas > 0) {
    const p = saidas / entradas;
    const nivel: Nivel = p >= L.comprometRuim ? 'ruim' : p >= L.comprometAtencao ? 'atencao' : 'ok';
    ind.push({
      id: 'renda',
      emoji: '💼',
      titulo: 'Renda comprometida',
      nivel,
      destaque: pct(p),
      texto: `${brl(saidas)} de ${brl(entradas)} em ${mesLabel(mes)} ${ehFuturo ? 'já estão previstos' : 'vão para despesas, contas e faturas'}.`,
      dica: nivel === 'ok' ? `Boa margem. Referência: abaixo de ${pct(L.comprometAtencao)} da renda.` : nivel === 'atencao' ? `Margem apertada (acima de ${pct(L.comprometAtencao)}). Vale segurar gastos variáveis.` : `Quase tudo que entra já saiu (acima de ${pct(L.comprometRuim)}). Priorizem cortar despesas variáveis.`,
    });
  } else {
    ind.push({ id: 'renda', emoji: '💼', titulo: 'Renda comprometida', nivel: 'info', destaque: '—', texto: `Sem entradas lançadas em ${mesLabel(mes)}.`, dica: 'Lancem as entradas (salários etc.) para o painel comparar com os gastos.' });
  }

  // 2) Projeção de fim do mês (só no mês atual): avulsas seguem o ritmo; contas/faturas já estão previstas
  if (ehAtual && entradas > 0) {
    const dia = Number(hoje.slice(8, 10));
    const n = diasNoMes(mes);
    const avulsas = d.despesas.filter((x) => mesDe(x.data) === mes).reduce((t, x) => t + x.valor, 0);
    if (dia >= 5) {
      const proj = (avulsas / dia) * n;
      const sobra = entradas - (saidas - avulsas + proj) - guardado;
      const nivel: Nivel = sobra < 0 ? 'ruim' : sobra < entradas * 0.05 ? 'atencao' : 'ok';
      ind.push({
        id: 'proj',
        emoji: '🔮',
        titulo: 'Projeção do fim do mês',
        nivel,
        destaque: `${sobra < 0 ? '−' : ''}${brl(Math.abs(sobra))}`,
        texto: sobra < 0 ? `No ritmo atual de gastos avulsos, faltarão ${brl(-sobra)} no fim de ${mesLabel(mes)}.` : `No ritmo atual, devem sobrar ${brl(sobra)} no fim de ${mesLabel(mes)}.`,
        dica: sobra < 0 ? 'Reduzam os gastos avulsos dos próximos dias para não fechar no negativo.' : undefined,
      });
    } else {
      ind.push({ id: 'proj', emoji: '🔮', titulo: 'Projeção do fim do mês', nivel: 'info', destaque: '—', texto: 'Disponível a partir do dia 5, quando já há gastos para calcular o ritmo.' });
    }
  } else if (!ehAtual && entradas > 0) {
    const sobra = entradas - saidas - guardado;
    ind.push({
      id: 'proj',
      emoji: ehFuturo ? '🔮' : '🧮',
      titulo: ehFuturo ? 'Saldo previsto' : 'Saldo do mês',
      nivel: sobra < 0 ? 'ruim' : 'ok',
      destaque: `${sobra < 0 ? '−' : ''}${brl(Math.abs(sobra))}`,
      texto: `${ehFuturo ? 'Previsto' : 'Resultado'} de ${mesLabel(mes)}: entradas − saídas − caixinhas.`,
    });
  }

  // 3) Taxa de poupança (o que sobrou da renda)
  if (entradas > 0 && !ehFuturo) {
    const taxa = (entradas - saidas) / entradas;
    const nivel: Nivel = taxa < 0 ? 'ruim' : taxa < L.poupancaMeta ? 'atencao' : 'ok';
    ind.push({
      id: 'poupanca',
      emoji: '🌱',
      titulo: 'Taxa de poupança',
      nivel,
      destaque: pct(taxa),
      texto: taxa < 0 ? 'Gastaram mais do que entrou.' : `Sobrou ${pct(taxa)} da renda${ehAtual ? ' até agora' : ''}.`,
      dica: taxa >= L.poupancaBoa ? 'Excelente: acima de 20% da renda.' : `Meta de vocês: guardar pelo menos ${pct(L.poupancaMeta)} da renda.`,
    });
  }

  // 4) Categorias que mais subiram em relação ao mês anterior
  {
    const ant = mudaMes(mes, -1);
    const a = gastoPorCategoria(d, mes);
    const b = gastoPorCategoria(d, ant);
    const subiram = Object.keys(a)
      .map((c) => ({ c, dif: a[c] - (b[c] ?? 0), base: b[c] ?? 0, val: a[c] }))
      .filter((x) => x.base > 0 && x.dif >= 100 && x.dif / x.base >= L.alta)
      .sort((x, y) => y.dif - x.dif)
      .slice(0, 3);
    if (subiram.length) {
      ind.push({
        id: 'subiu',
        emoji: '📈',
        titulo: 'Gastos que subiram',
        nivel: 'atencao',
        destaque: `${subiram.length} categoria${subiram.length > 1 ? 's' : ''}`,
        texto: subiram.map((x) => `${catDe(x.c).emoji} ${catDe(x.c).nome}: ${brl(x.val)} (+${brl(x.dif)} vs ${mesLabel(ant, true)})`).join('\n'),
        dica: ehAtual ? 'O mês ainda não acabou: esses aumentos já passaram do mês anterior.' : undefined,
      });
    } else if (Object.keys(b).length) {
      ind.push({ id: 'subiu', emoji: '📈', titulo: 'Gastos que subiram', nivel: 'ok', destaque: 'nenhum', texto: `Nenhuma categoria subiu muito em relação a ${mesLabel(ant)}.` });
    }
  }

  // 5) Meses seguintes já comprometidos (parcelas + recorrentes)
  {
    let ref = entradas;
    if (ref <= 0) {
      const v = [1, 2, 3].map((i) => entradasDoMes(d, mudaMes(atual, -i))).filter((x) => x > 0);
      ref = v.length ? v.reduce((t, x) => t + x, 0) / v.length : 0;
    }
    const base = ehFuturo ? mes : atual;
    const prox = [1, 2, 3].map((i) => ({ m: mudaMes(base, i), v: totalMes(d, mudaMes(base, i)) }));
    if (ref > 0 && prox.some((x) => x.v > 0)) {
      const pior = prox.reduce((a, b) => (b.v > a.v ? b : a));
      const p = pior.v / ref;
      const nivel: Nivel = p >= L.comprometRuim ? 'ruim' : p >= L.comprometAtencao ? 'atencao' : 'ok';
      ind.push({
        id: 'futuro',
        emoji: '🗓️',
        titulo: 'Próximos 3 meses',
        nivel,
        destaque: pct(p),
        texto: `O mês mais pesado é ${mesLabel(pior.m)}: ${brl(pior.v)} já previstos (parcelas e recorrentes) sobre uma renda de referência de ${brl(ref)}.`,
        dica: nivel === 'ok' ? undefined : 'Evitem novas parcelas: o futuro já está bem comprometido.',
      });
    }
  }

  // 6) Limite dos cartões
  {
    const cs = d.cartoes.filter((c) => c.limite > 0).map((c) => ({ c, p: limiteUsado(d, c.id) / c.limite }));
    if (cs.length) {
      const pior = cs.reduce((a, b) => (b.p > a.p ? b : a));
      const nivel: Nivel = pior.p > 1 ? 'ruim' : pior.p >= L.limiteCartao ? 'atencao' : 'ok';
      ind.push({
        id: 'limite',
        emoji: '💳',
        titulo: 'Limite dos cartões',
        nivel,
        destaque: pct(pior.p),
        texto: `${pior.c.nome} é o mais usado: ${pct(pior.p)} do limite comprometido${cs.length > 1 ? ` (${cs.length} cartões com limite)` : ''}.`,
        dica: nivel === 'ok' ? undefined : 'Limite quase cheio deixa sem folga para imprevistos.',
      });
    }
  }

  // 7) Reserva de emergência: caixinhas ÷ despesa média dos 3 últimos meses fechados
  {
    const guardadoTotal = d.metas.reduce((t, m) => t + saldoDe(d.movs, m.id), 0);
    const meses = [1, 2, 3].map((i) => totalMes(d, mudaMes(atual, -i))).filter((x) => x > 0);
    if (meses.length) {
      const media = meses.reduce((t, x) => t + x, 0) / meses.length;
      const cobre = guardadoTotal / media;
      const nivel: Nivel = cobre < L.reservaMin ? 'atencao' : 'ok'; // reserva é meta de longo prazo: nunca fica vermelha sozinha
      ind.push({
        id: 'reserva',
        emoji: '🛟',
        titulo: 'Reserva de emergência',
        nivel,
        destaque: `${cobre.toFixed(1).replace('.', ',')} ${cobre >= 1.95 ? 'meses' : 'mês'}`,
        texto: `As caixinhas somam ${brl(guardadoTotal)}, o que cobre cerca de ${cobre.toFixed(1).replace('.', ',')} mês de despesas (média de ${brl(media)}/mês).`,
        dica: cobre >= L.reservaMin ? `Referência: de ${L.reservaMin} a ${L.reservaMax} meses de despesas guardados.` : `Referência: de ${L.reservaMin} a ${L.reservaMax} meses de despesas. Uma caixinha "Reserva de emergência" ajuda a chegar lá.`,
      });
    }
  }

  const ordem: Nivel[] = ['ok', 'info', 'atencao', 'ruim'];
  const reais = ind.filter((i) => i.nivel !== 'info');
  const geral: Nivel = reais.length === 0 ? 'info' : reais.reduce<Nivel>((w, i) => (ordem.indexOf(i.nivel) > ordem.indexOf(w) ? i.nivel : w), 'ok');
  const ruins = ind.filter((i) => i.nivel === 'ruim');
  const atenc = ind.filter((i) => i.nivel === 'atencao');
  const titulo = geral === 'ruim' ? 'Caminho preocupante' : geral === 'atencao' ? 'Atenção' : geral === 'ok' ? 'Tudo certo' : 'Faltam dados';
  const resumo =
    geral === 'ruim'
      ? `Ponto crítico: ${ruins.map((i) => i.titulo.toLowerCase()).join(', ')}.`
      : geral === 'atencao'
        ? `Vale olhar: ${atenc.map((i) => i.titulo.toLowerCase()).join(', ')}.`
        : geral === 'ok'
          ? 'Os indicadores estão dentro das referências.'
          : 'Lancem entradas e despesas para o painel funcionar.';
  return { indicadores: ind, geral, titulo, resumo };
}

import { COR } from './ui';
export const corNivel = (n: Nivel) => (n === 'ruim' ? COR.ruim : n === 'atencao' ? COR.aviso : n === 'ok' ? COR.bom : COR.sub);
export const emojiNivel = (n: Nivel) => (n === 'ruim' ? '🔴' : n === 'atencao' ? '🟡' : n === 'ok' ? '🟢' : '⚪');
