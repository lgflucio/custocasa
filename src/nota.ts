// Interpreta o texto lido (OCR) de um cupom/nota fiscal e sugere os campos da compra.
// Funções puras, sem dependências, para poderem ser testadas à parte.
import { CATEGORIAS } from './core';

export type DadosNota = {
  valor?: number;
  dataISO?: string;
  descricao?: string;
  categoria?: string;
  parcelas?: number;
  fonte?: 'ia' | 'ocr';
  texto: string;
};

const MONEY = /(?<![\d.,])(\d{1,3}(?:\.\d{3})*|\d+)[,.](\d{2})(?![\d])/g;

function valoresDaLinha(linha: string): number[] {
  const out: number[] = [];
  for (const m of linha.matchAll(MONEY)) {
    const n = parseFloat(m[1].replace(/\./g, '') + '.' + m[2]);
    if (n > 0 && n < 1_000_000) out.push(n);
  }
  return out;
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function acharTotal(texto: string): number | undefined {
  const linhas = texto.split(/\r?\n/).map((l) => semAcento(l).toUpperCase());
  // Prioridade: "valor a pagar" > "valor total" > "total" (nunca "subtotal"/"desconto").
  const prioridades = [/VALOR\s*A\s*PAGAR/, /VALOR\s*TOTAL/, /TOTAL\s*(R\$|GERAL|A\s*PAGAR)?/];
  for (const re of prioridades) {
    for (let i = linhas.length - 1; i >= 0; i--) {
      const l = linhas[i];
      if (!re.test(l) || /SUB\s*-?\s*TOTAL|DESCONTO|ITENS|QTD|TRIBUT|IMPOSTO/.test(l)) continue;
      const v = valoresDaLinha(l);
      if (v.length) return v[v.length - 1];
      const prox = valoresDaLinha(linhas[i + 1] ?? '');
      if (prox.length) return prox[prox.length - 1];
    }
  }
  // Último recurso: maior valor do cupom.
  const todos = linhas.flatMap(valoresDaLinha);
  return todos.length ? Math.max(...todos) : undefined;
}

export function acharData(texto: string, hoje = new Date()): string | undefined {
  for (const m of texto.matchAll(/(?<!\d)(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})(?!\d)/g)) {
    const d = +m[1];
    const mes = +m[2];
    let a = +m[3];
    if (m[3].length === 2) a += 2000;
    if (d < 1 || d > 31 || mes < 1 || mes > 12) continue;
    const dt = new Date(a, mes - 1, d);
    if (dt.getMonth() !== mes - 1) continue;
    const limite = new Date(hoje.getFullYear() + 1, 0, 1);
    if (dt >= limite || a < 2000) continue;
    const p = (n: number) => String(n).padStart(2, '0');
    return `${a}-${p(mes)}-${p(d)}`;
  }
  return undefined;
}

export function acharEstabelecimento(texto: string): string | undefined {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const l of linhas.slice(0, 8)) {
    const letras = (l.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
    if (letras < 4 || letras < l.length * 0.5) continue;
    if (/CNPJ|CPF|CUPOM|DANFE|NFC|NOTA|DOCUMENTO|EXTRATO|FISCAL/i.test(l)) continue;
    const limpo = l.replace(/[^A-Za-zÀ-ÿ0-9 &'.-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (limpo.length >= 4) return limpo.slice(0, 40);
  }
  return undefined;
}

const PALAVRAS: [string, RegExp][] = [
  ['mercado', /MERCAD|SUPERMERC|ATACAD|HORTI|PADARIA|ACOUGUE|EMPORIO|ASSAI|CARREFOUR|ATACADAO/],
  ['saude', /FARMAC|DROG|RAIA|PACHECO|PANVEL|CLINICA|LABORAT/],
  ['transporte', /POSTO|COMBUST|GASOLIN|ESTACIONAMENTO|AUTO ?POSTO|UBER/],
  ['lazer', /RESTAUR|LANCHON|PIZZA|BAR |CINEMA|CAFE|SORVET|HAMBURG/],
  ['educacao', /ESCOLA|LIVRARIA|PAPELARIA|CURSO/],
];

export function acharCategoria(texto: string): string | undefined {
  const t = semAcento(texto).toUpperCase();
  for (const [id, re] of PALAVRAS) if (re.test(t) && CATEGORIAS.some((c) => c.id === id)) return id;
  return undefined;
}

export function interpretarNota(texto: string): DadosNota {
  return {
    texto,
    valor: acharTotal(texto),
    dataISO: acharData(texto),
    descricao: acharEstabelecimento(texto),
    categoria: acharCategoria(texto),
  };
}
