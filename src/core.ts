export type Category = { id: string; nome: string; emoji: string; cor: string; ativa?: boolean };

export type Despesa = {
  id: string;
  descricao: string;
  valor: number;
  categoria: string;
  data: string; // YYYY-MM-DD
  fixa: boolean; // conta fixa (aluguel, internet...) ou variável
  fixaId?: string; // gerada automaticamente a partir de uma conta fixa
};

// Conta fixa mensal (aluguel, internet...) que vira despesa sozinha todo mês
export type Fixa = { id: string; descricao: string; valor: number; categoria: string; dia: number };

// Caixinha: meta de economia com valor alvo (e prazo opcional). O saldo vem dos movimentos.
export type Meta = { id: string; nome: string; emoji: string; alvo: number; prazo?: string };
// Movimento de uma caixinha: valor positivo = depósito, negativo = retirada
export type Mov = { id: string; metaId: string; valor: number; data: string };

// Conta do mês (checklist): boleto, aluguel, luz... com vencimento e "dar baixa" quando paga
export type Conta = {
  id: string;
  nome: string;
  previsto: number;
  vencimento: string; // YYYY-MM-DD
  categoria: string;
  debitoAuto: boolean;
  pago: boolean;
  valorPago?: number;
  pagoEm?: string;
  fixaId?: string; // gerada automaticamente a partir de uma conta recorrente
};

// Entrada (receita): salário, renda extra...
export type Entrada = { id: string; descricao: string; valor: number; data: string };

export type Cartao = { id: string; nome: string; final?: string; limite: number; fechamento: number; vencimento: number; cor: string };

// Compra no cartão: à vista (1 parcela), parcelada ou recorrente (assinatura, todo mês)
export type Compra = {
  id: string;
  cartaoId: string;
  descricao: string;
  valor: number; // valor total (parcelada) ou valor mensal (recorrente)
  parcelas: number;
  data: string;
  categoria: string;
  recorrente: boolean;
};

export type Dados = {
  despesas: Despesa[];
  fixas: Fixa[];
  orcamento: number;
  metas: Meta[];
  movs: Mov[];
  metasOk: boolean; // false se as tabelas de caixinhas ainda não foram criadas no banco
  contas: Conta[];
  entradas: Entrada[];
  cartoes: Cartao[];
  compras: Compra[];
  pessoalOk: boolean; // false se as tabelas de contas/entradas/cartões ainda não foram criadas
};

export const CORES_CARTAO = [
  { nome: 'Roxo', cor: '#7c3aed' },
  { nome: 'Preto', cor: '#1f2937' },
  { nome: 'Vermelho', cor: '#dc2626' },
  { nome: 'Azul', cor: '#2563eb' },
  { nome: 'Verde', cor: '#059669' },
  { nome: 'Laranja', cor: '#ea580c' },
];

export const EMOJIS_META = ['🎯', '🏖️', '🚗', '🏠', '🎓', '💍', '🎁', '🩺', '📱', '🐷'];

export const saldoDe = (movs: Mov[], metaId: string) => movs.filter((m) => m.metaId === metaId).reduce((x, m) => x + m.valor, 0);

// Catálogo padrão. O usuário pode ocultar/renomear estas e criar outras (guardadas como registros "cat:<id>" em contas).
const CATEGORIAS_BASE: Category[] = [
  { id: 'moradia', nome: 'Moradia / Aluguel', emoji: '🏠', cor: '#6366f1' },
  { id: 'energia', nome: 'Energia elétrica', emoji: '💡', cor: '#f59e0b' },
  { id: 'agua', nome: 'Água', emoji: '🚿', cor: '#0ea5e9' },
  { id: 'internet', nome: 'Internet / TV', emoji: '📶', cor: '#8b5cf6' },
  { id: 'contas', nome: 'Outras contas', emoji: '🧾', cor: '#d97706' },
  { id: 'mercado', nome: 'Supermercado', emoji: '🛒', cor: '#10b981' },
  { id: 'saude', nome: 'Saúde / Farmácia', emoji: '💊', cor: '#ef4444' },
  { id: 'educacao', nome: 'Educação', emoji: '🎓', cor: '#14b8a6' },
  { id: 'transporte', nome: 'Transporte', emoji: '🚗', cor: '#3b82f6' },
  { id: 'lazer', nome: 'Lazer', emoji: '🎬', cor: '#ec4899' },
  { id: 'assinaturas', nome: 'Assinaturas', emoji: '🔁', cor: '#a855f7' },
  { id: 'servicos', nome: 'Serviços', emoji: '🛠️', cor: '#78716c' },
  { id: 'investimentos', nome: 'Investimentos', emoji: '📈', cor: '#22c55e' },
  { id: 'delivery', nome: 'Delivery / Restaurantes', emoji: '🍔', cor: '#f97316' },
  { id: 'vestuario', nome: 'Vestuário', emoji: '👕', cor: '#d946ef' },
  { id: 'moradia_fixas', nome: 'Moradia – Despesas Fixas', emoji: '🏘️', cor: '#4f46e5' },
  { id: 'moradia_manut', nome: 'Moradia – Manutenção', emoji: '🔧', cor: '#a16207' },
  { id: 'presentes', nome: 'Presentes e Doações', emoji: '🎁', cor: '#e11d48' },
  { id: 'produtos', nome: 'Produtos', emoji: '🛍️', cor: '#0891b2' },
  { id: 'autocuidado', nome: 'Autocuidado', emoji: '💆', cor: '#db2777' },
  { id: 'veiculo_comb', nome: 'Veículo – Combustível', emoji: '⛽', cor: '#2563eb' },
  { id: 'veiculo_manut', nome: 'Veículo – Manutenção', emoji: '🔩', cor: '#475569' },
  { id: 'outras_despesas', nome: 'Outras Despesas', emoji: '🧩', cor: '#6b7280' },
  { id: 'outros', nome: 'Outros', emoji: '📦', cor: '#64748b' },
];

// Lista viva (atualizada por aplicarCategorias sempre que os dados carregam)
export const CATEGORIAS: Category[] = CATEGORIAS_BASE.map((c) => ({ ...c }));

export const catDe = (id: string) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS.find((c) => c.id === 'outros')!;

// Categoria sugerida num formulário novo: a primeira que o usuário deixou visível
export const categoriaPadrao = () => (CATEGORIAS.find((c) => c.ativa !== false) ?? CATEGORIAS[0]).id;

export const EMOJIS_CATEGORIA = ['🍔', '🛒', '🏠', '🚗', '⛽', '💊', '🎓', '🎬', '👕', '🎁', '🐶', '👶', '✈️', '💇', '🛠️', '💼', '🏋️', '📚', '🎮', '☕'];
export const CORES_CATEGORIA = ['#6366f1', '#0ea5e9', '#10b981', '#22c55e', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#a855f7', '#64748b'];

const ehCategoriaReg = (c: { id: string }) => c.id.startsWith('cat:');

// Monta CATEGORIAS = padrão + ajustes (renomear/ocultar) + categorias criadas pelo usuário
export const aplicarCategorias = (contas: Conta[]) => {
  const lista = CATEGORIAS_BASE.map((c) => ({ ...c }));
  for (const r of contas.filter(ehCategoriaReg)) {
    const id = r.id.slice(4);
    const [emoji, cor, ativa] = r.categoria.split('|');
    const cat: Category = { id, nome: r.nome, emoji: emoji || '📦', cor: cor || '#64748b', ativa: ativa !== '0' };
    const i = lista.findIndex((c) => c.id === id);
    if (i >= 0) lista[i] = cat;
    else lista.push(cat);
  }
  CATEGORIAS.splice(0, CATEGORIAS.length, ...lista);
};

export const registroCategoria = (c: Category): Conta => ({
  id: `cat:${c.id}`,
  nome: c.nome,
  previsto: 0,
  vencimento: '2000-01-01',
  categoria: `${c.emoji}|${c.cor}|${c.ativa === false ? 0 : 1}`,
  debitoAuto: false,
  pago: true,
});

// Foto do casal: guardada como registro 'foto:casal' (a imagem em texto data-URL no campo categoria)
export const fotoDoCasal = (contas: Conta[], id = 'foto:casal') => contas.find((c) => c.id === id)?.categoria || undefined;
export const registroFoto = (url: string, id = 'foto:casal'): Conta => ({ id, nome: id === 'foto:fundo' ? 'Plano de fundo' : 'Foto do casal', previsto: 0, vencimento: '2000-01-01', categoria: url, debitoAuto: false, pago: true });

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Só o servidor (função de avisos) fixa o "hoje", para usar a data de Brasília em vez da do servidor (UTC).
let hojeFixo: string | undefined;
export const fixarHoje = (iso?: string) => {
  hojeFixo = iso;
};

export const hojeISO = () => {
  if (hojeFixo) return hojeFixo;
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const mesDe = (iso: string) => iso.slice(0, 7); // YYYY-MM

export const mesLabel = (ym: string, curto = false) => {
  const [y, m] = ym.split('-').map(Number);
  const nome = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', curto ? { month: 'short' } : { month: 'long', year: 'numeric' });
  return nome.charAt(0).toUpperCase() + nome.slice(1).replace('.', '');
};

export const mudaMes = (ym: string, delta: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const diasNoMes = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

export const dataDaFixa = (ym: string, dia: number) =>
  `${ym}-${String(Math.min(dia, diasNoMes(ym))).padStart(2, '0')}`;

// Datas no padrão brasileiro (DD/MM/AAAA) para digitar; internamente continua AAAA-MM-DD
export const isoParaBR = (iso: string) => iso.split('-').reverse().join('/');

export const maskDataBR = (txt: string) => {
  const d = txt.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

// "25/01/2027" -> "2027-01-25" (ou null se a data não existir)
export const dataBRparaISO = (br: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  if (!m) return null;
  const [, dd, mm, aaaa] = m;
  const d = new Date(Number(aaaa), Number(mm) - 1, Number(dd));
  if (d.getFullYear() !== Number(aaaa) || d.getMonth() !== Number(mm) - 1 || d.getDate() !== Number(dd)) return null;
  return `${aaaa}-${mm}-${dd}`;
};

// "1.234,56" ou "1234.56" -> número
export const parseValor = (txt: string) => {
  const limpo = txt.replace(/[^\d,.-]/g, '');
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const n = parseFloat(normal);
  return Number.isFinite(n) ? n : NaN;
};

/* ------------------------------------------------------------------ cartões */

// Mês (AAAA-MM) da fatura em que uma compra cai. A fatura é identificada pelo mês de VENCIMENTO.
// Compra ANTES do dia de fechamento entra na fatura que fecha neste mês; do dia do fechamento em diante, na do mês seguinte.
export const faturaInicial = (dataISO: string, c: Pick<Cartao, 'fechamento' | 'vencimento'>) => {
  const dia = Number(dataISO.slice(8, 10));
  const mesCompra = mesDe(dataISO);
  const mesFecha = dia < c.fechamento ? mesCompra : mudaMes(mesCompra, 1);
  return c.vencimento > c.fechamento ? mesFecha : mudaMes(mesFecha, 1);
};

export type ItemFatura = { compra: Compra; n: number; de: number; valor: number; mes: string };

// Divide o total em parcelas com centavos corretos (a diferença vai para a 1ª parcela)
export const valorParcela = (total: number, parcelas: number, n: number) => {
  const base = Math.floor((total / parcelas) * 100) / 100;
  return n === 1 ? Math.round((total - base * (parcelas - 1)) * 100) / 100 : base;
};

// Itens da fatura de um mês (opcionalmente de um só cartão)
export const itensFatura = (d: Pick<Dados, 'compras' | 'cartoes'>, mes: string, cartaoId?: string): ItemFatura[] => {
  const itens: ItemFatura[] = [];
  for (const c of d.compras) {
    if (cartaoId && c.cartaoId !== cartaoId) continue;
    const cartao = d.cartoes.find((x) => x.id === c.cartaoId);
    if (!cartao) continue;
    const inicio = faturaInicial(c.data, cartao);
    if (c.recorrente) {
      if (mes >= inicio) itens.push({ compra: c, n: 0, de: 0, valor: c.valor, mes });
      continue;
    }
    const k = mesesEntre(inicio, mes); // 0 = 1ª parcela
    if (k >= 0 && k < c.parcelas) itens.push({ compra: c, n: k + 1, de: c.parcelas, valor: valorParcela(c.valor, c.parcelas, k + 1), mes });
  }
  return itens;
};

export const mesesEntre = (a: string, b: string) => {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
};

export const totalFatura = (d: Pick<Dados, 'compras' | 'cartoes'>, mes: string, cartaoId?: string) =>
  itensFatura(d, mes, cartaoId).reduce((t, i) => t + i.valor, 0);

// Uma parcela está "quitada" quando o vencimento da fatura dela já passou
export const faturaQuitada = (mes: string, cartao: Cartao) => {
  const atual = mesDe(hojeISO());
  if (mes < atual) return true;
  return mes === atual && Number(hojeISO().slice(8, 10)) > cartao.vencimento;
};

// Quanto do limite está comprometido: parcelas futuras (a partir da fatura atual) de todas as compras do cartão
export const limiteUsado = (d: Pick<Dados, 'compras' | 'cartoes'>, cartaoId: string) => {
  const atual = mesDe(hojeISO());
  const cartao = d.cartoes.find((x) => x.id === cartaoId);
  if (!cartao) return 0;
  let usado = 0;
  for (const c of d.compras.filter((x) => x.cartaoId === cartaoId && !x.recorrente)) {
    const inicio = faturaInicial(c.data, cartao);
    for (let n = 1; n <= c.parcelas; n++) {
      const mes = mudaMes(inicio, n - 1);
      if (mes > atual || (mes === atual && !faturaQuitada(mes, cartao))) usado += valorParcela(c.valor, c.parcelas, n);
    }
  }
  return usado;
};

/* --------------------------------------------------------------- totais */

export const valorConta = (c: Conta) => (c.pago ? c.valorPago ?? c.previsto : c.previsto);

// A baixa de uma fatura de cartão fica guardada como uma "conta" com id fat:<cartão>:<mês>.
// Ela NÃO entra em contasDoMes (a fatura já é somada à parte em totalMes).
export const ehFatura = (c: { id: string }) => c.id.startsWith('fat:');

// Registros de apoio guardados na tabela de contas (não aparecem como contas):
//   fat:<cartão>:<mês>  baixa da fatura | pula:<recorrente>:<mês>  recorrente excluída só naquele mês
//   fim:<recorrente>:<mês>  recorrente encerrada a partir daquele mês (inclusive)
export const ehEspecial = (c: { id: string }) => c.id.startsWith('fat:') || c.id.startsWith('fim:') || c.id.startsWith('pula:') || c.id.startsWith('cat:') || c.id.startsWith('foto:') || c.id.startsWith('cfg:');
export const ehProjecao = (c: { id: string }) => c.id.startsWith('fix:'); // recorrente ainda não lançada (meses futuros)

export const fimDaFixa = (d: Pick<Dados, 'contas'>, fixaId: string): string | undefined =>
  d.contas
    .filter((c) => c.id.startsWith(`fim:${fixaId}:`))
    .map((c) => c.id.split(':')[2])
    .sort()[0];
export const fixaPulada = (d: Pick<Dados, 'contas'>, fixaId: string, mes: string) => d.contas.some((c) => c.id === `pula:${fixaId}:${mes}`);
export const fixaAtivaEm = (d: Pick<Dados, 'contas'>, fixaId: string, mes: string) => {
  const fim = fimDaFixa(d, fixaId);
  return (!fim || mes < fim) && !fixaPulada(d, fixaId, mes);
};

// Contas recorrentes aparecem já nos meses seguintes (o mês atual é lançado de verdade ao abrir o app)
export const projecoesDoMes = (d: Pick<Dados, 'contas' | 'fixas' | 'pessoalOk'>, mes: string, incluirAtual = false): Conta[] => {
  if (!d.pessoalOk || (mes < mesDe(hojeISO())) || (!incluirAtual && mes === mesDe(hojeISO()))) return [];
  return d.fixas
    .filter((f) => fixaAtivaEm(d, f.id, mes) && !d.contas.some((c) => c.fixaId === f.id && mesDe(c.vencimento) === mes))
    .map((f) => ({
      id: `fix:${f.id}:${mes}`,
      nome: f.descricao,
      previsto: f.valor,
      vencimento: dataDaFixa(mes, f.dia),
      categoria: f.categoria,
      debitoAuto: false,
      pago: false,
      fixaId: f.id,
    }));
};

export const contasDoMes = (d: Pick<Dados, 'contas' | 'fixas' | 'pessoalOk'>, mes: string): Conta[] => [
  ...d.contas.filter((c) => !ehEspecial(c) && mesDe(c.vencimento) === mes),
  ...projecoesDoMes(d, mes),
];

// Faturas do mês (por vencimento) vistas como contas: previsto = total da fatura; pago/não pago vem da baixa guardada.
export const faturasComoContas = (d: Pick<Dados, 'contas' | 'compras' | 'cartoes'>, mes: string): Conta[] =>
  d.cartoes.flatMap((cartao) => {
    const total = totalFatura(d, mes, cartao.id);
    const id = `fat:${cartao.id}:${mes}`;
    const rec = d.contas.find((c) => c.id === id);
    if (total <= 0 && !rec) return [];
    return [
      {
        id,
        nome: `Fatura ${cartao.nome}`,
        previsto: total,
        vencimento: dataDaFixa(mes, cartao.vencimento),
        categoria: 'outros',
        debitoAuto: false,
        pago: rec?.pago ?? false,
        valorPago: rec?.valorPago,
        pagoEm: rec?.pagoEm,
      },
    ];
  });

export const contasEFaturas = (d: Pick<Dados, 'contas' | 'compras' | 'cartoes' | 'fixas' | 'pessoalOk'>, mes: string): Conta[] => [...contasDoMes(d, mes), ...faturasComoContas(d, mes)];

// Contas e faturas vencidas e não pagas, de qualquer mês
export const contasAtrasadas = (d: Pick<Dados, 'contas' | 'compras' | 'cartoes'>): Conta[] => {
  const hoje = hojeISO();
  const lista = d.contas.filter((c) => !ehEspecial(c) && !c.pago && c.vencimento < hoje);
  const inicio = d.compras.map((c) => mesDe(c.data)).sort()[0];
  if (inicio) {
    let m = inicio;
    for (let i = 0; i < 60 && m <= mesDe(hoje); i++, m = mudaMes(m, 1)) {
      lista.push(...faturasComoContas(d, m).filter((f) => !f.pago && f.vencimento < hoje));
    }
  }
  return lista;
};

// Tudo o que sai no mês: despesas avulsas + contas do mês + fatura dos cartões
export const totalMes = (d: Dados, mes: string) =>
  d.despesas.filter((x) => mesDe(x.data) === mes).reduce((t, x) => t + x.valor, 0) +
  contasDoMes(d, mes).reduce((t, c) => t + valorConta(c), 0) +
  totalFatura(d, mes);

export const entradasDoMes = (d: Pick<Dados, 'entradas'>, mes: string) => d.entradas.filter((e) => mesDe(e.data) === mes).reduce((t, e) => t + e.valor, 0);

// Líquido movimentado em caixinhas no mês (depósitos − retiradas)
export const guardadoNoMes = (d: Pick<Dados, 'movs'>, mes: string) => d.movs.filter((m) => mesDe(m.data) === mes).reduce((t, m) => t + m.valor, 0);

// Saldo disponível do mês: entradas − despesas/contas/faturas − o que foi guardado nas caixinhas (retirar devolve ao saldo)
export const saldoDisponivel = (d: Dados, mes: string) => entradasDoMes(d, mes) - totalMes(d, mes) - guardadoNoMes(d, mes);
