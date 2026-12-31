import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { Backend } from './backend';
import {
  Cartao,
  Conta,
  Dados,
  brl,
  catDe,
  contasEFaturas,
  ehFatura,
  entradasDoMes,
  faturaQuitada,
  hojeISO,
  isoParaBR,
  itensFatura,
  limiteUsado,
  mesDe,
  mesLabel,
  mudaMes,
  totalFatura,
  totalMes,
  valorConta,
  valorParcela,
  faturaInicial,
  Compra,
  Entrada,
} from './core';
import { FILTRO_VAZIO, Filtro, FiltroBusca, filtroAtivo, passaFiltro } from './Filtros';
import { confirma } from './Forms';
import { Barra, NavMes, corOrc } from './Telas';
import { COR, s } from './ui';

type Tenta = (fn: () => Promise<void>) => Promise<void>;

export function AvisoSetup({ texto }: { texto: string }) {
  return (
    <View style={{ padding: 20 }}>
      <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: COR.aviso }]}>
        <Text style={s.titulo}>Falta ativar esta parte</Text>
        <Text style={s.txt}>{texto}</Text>
      </View>
    </View>
  );
}

const SETUP = 'As tabelas ainda não existem no seu Supabase. Rode o arquivo supabase/pessoal.sql no SQL Editor (uma vez) e recarregue o app.';

function diasAte(iso: string) {
  return Math.round((new Date(iso + 'T00:00:00').getTime() - new Date(hojeISO() + 'T00:00:00').getTime()) / 86400000);
}

/* ---------------------------------------------------------- CONTAS DO MÊS */
export function ContasMes({
  dados,
  mes,
  setMes,
  onBaixa,
  ir,
}: {
  dados: Dados;
  mes: string;
  setMes: (m: string) => void;
  onBaixa: (c: Conta) => void;
  ir: (t: string) => void;
}) {
  const lista = useMemo(() => contasEFaturas(dados, mes).sort((a, b) => a.vencimento.localeCompare(b.vencimento)), [dados, mes]);
  if (!dados.pessoalOk) return <AvisoSetup texto={SETUP} />;

  const previsto = lista.reduce((t, c) => t + c.previsto, 0);
  const pago = lista.filter((c) => c.pago).reduce((t, c) => t + valorConta(c), 0);
  const abertoVal = lista.filter((c) => !c.pago).reduce((t, c) => t + c.previsto, 0);
  const qtdPagas = lista.filter((c) => c.pago).length;

  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <FlatList
        data={lista}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListHeaderComponent={
          <>
            <View style={s.card}>
              <Text style={s.sub}>Total previsto no mês</Text>
              <Text style={s.grande}>{brl(previsto)}</Text>
              <Barra pct={lista.length ? qtdPagas / lista.length : 0} cor={COR.bom} />
              <View style={[s.linha, { marginTop: 8 }]}>
                <Text style={{ color: COR.bom, fontWeight: '600' }}>✓ Pago: {brl(pago)}</Text>
                <Text style={{ color: COR.ruim, fontWeight: '600' }}>Em aberto: {brl(abertoVal)}</Text>
              </View>
              <Text style={[s.sub, { marginTop: 4 }]}>
                {qtdPagas} de {lista.length} contas pagas
              </Text>
            </View>
            <Pressable style={[s.card, s.linha, { justifyContent: 'flex-start' }]} onPress={() => ir('fixas')}>
              <Text style={{ fontSize: 22 }}>🔁</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.txt, { fontWeight: '600' }]}>Contas recorrentes</Text>
                <Text style={s.sub}>Aluguel, internet… entram sozinhas todo mês</Text>
              </View>
              <Text style={{ color: COR.sub, fontSize: 20 }}>›</Text>
            </Pressable>
          </>
        }
        ListEmptyComponent={
          <Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>Nenhuma conta neste mês. Toque no ＋ para cadastrar (aluguel, luz, internet…).</Text>
        }
        renderItem={({ item: c }) => {
          const cat = ehFatura(c) ? { emoji: '💳' } : catDe(c.categoria);
          const d = diasAte(c.vencimento);
          const atrasada = !c.pago && d < 0;
          const status = c.pago ? `✓ Paga em ${isoParaBR(c.pagoEm ?? c.vencimento)}` : atrasada ? `Atrasada há ${-d} dia${d === -1 ? '' : 's'}` : d === 0 ? 'Vence hoje' : d === 1 ? 'Vence amanhã' : `Vence em ${isoParaBR(c.vencimento).slice(0, 5)}`;
          return (
            <Pressable
              style={[s.card, { borderLeftWidth: 4, borderLeftColor: c.pago ? COR.bom : atrasada ? COR.ruim : d <= 3 ? COR.aviso : '#cbd5e1' }]}
              onPress={() => onBaixa(c)}
            >
              <View style={[s.linha, { gap: 10 }]}>
                <View
                  accessibilityLabel={c.pago ? 'Paga' : 'Em aberto'}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1.5,
                    borderColor: c.pago ? COR.bom : '#cbd5e1',
                    backgroundColor: c.pago ? COR.bom : 'transparent',
                  }}
                >
                  {c.pago && <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800', lineHeight: 16 }}>✓</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.txt, { fontWeight: '600', textDecorationLine: c.pago ? 'line-through' : 'none' }]}>
                    {cat.emoji} {c.nome}
                  </Text>
                  <Text style={[s.sub, { color: c.pago ? COR.bom : atrasada ? COR.ruim : COR.sub }]}>
                    {status}
                    {c.debitoAuto ? ' · débito automático' : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.valor}>{brl(valorConta(c))}</Text>
                  {c.pago && c.valorPago != null && c.valorPago !== c.previsto && <Text style={s.sub}>previsto {brl(c.previsto)}</Text>}
                </View>
              </View>
              {!c.pago && (
                <View style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#dcfce7', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                  <Text style={{ color: COR.bom, fontWeight: '700' }}>Dar baixa</Text>
                </View>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

/* --------------------------------------------------------------- ENTRADAS */
export function Entradas({ dados, mes, setMes, onEditar }: { dados: Dados; backend: Backend; tenta: Tenta; mes: string; setMes: (m: string) => void; onEditar: (e: Entrada) => void }) {
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  const ativo = filtroAtivo(filtro);
  const lista = useMemo(
    () =>
      dados.entradas
        .filter((e) => (ativo ? passaFiltro(filtro, e.data, [e.descricao]) : mesDe(e.data) === mes))
        .sort((a, b) => b.data.localeCompare(a.data)),
    [dados.entradas, mes, filtro, ativo]
  );
  if (!dados.pessoalOk) return <AvisoSetup texto={SETUP} />;
  const total = entradasDoMes(dados, mes);
  const saidas = totalMes(dados, mes);
  const saldo = total - saidas;
  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <FlatList
        data={lista}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListHeaderComponent={
          <>
            {ativo ? (
              <View style={s.card}>
                <Text style={s.sub}>
                  Resultado do filtro · {lista.length} entrada{lista.length === 1 ? '' : 's'}
                </Text>
                <Text style={[s.grande, { color: COR.bom }]}>{brl(lista.reduce((t, e) => t + e.valor, 0))}</Text>
              </View>
            ) : (
              <View style={s.card}>
                <Text style={s.sub}>Entradas do mês</Text>
                <Text style={[s.grande, { color: COR.bom }]}>{brl(total)}</Text>
                <View style={s.linha}>
                  <Text style={s.sub}>Saídas: {brl(saidas)}</Text>
                  <Text style={{ fontWeight: '700', color: saldo >= 0 ? COR.bom : COR.ruim }}>
                    Saldo: {saldo < 0 ? '−' : ''}
                    {brl(Math.abs(saldo))}
                  </Text>
                </View>
              </View>
            )}
            <FiltroBusca filtro={filtro} onChange={setFiltro} placeholder="Buscar entrada (descrição)…" />
          </>
        }
        ListEmptyComponent={
          <Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>
            {ativo ? 'Nenhuma entrada encontrada com esse filtro.' : 'Nenhuma entrada neste mês. Toque no ＋ para lançar (salário, renda extra…).'}
          </Text>
        }
        renderItem={({ item }) => {
          return (
            <Pressable style={[s.card, s.linha]} onPress={() => onEditar(item)}>
              <View style={{ flex: 1 }}>
                <Text style={s.txt}>💵 {item.descricao}</Text>
                <Text style={s.sub}>{isoParaBR(item.data)}</Text>
              </View>
              <Text style={[s.valor, { color: COR.bom }]}>+ {brl(item.valor)}</Text>
            </Pressable>
          );
        }}
        ListFooterComponent={lista.length ? <Text style={[s.sub, { textAlign: 'center' }]}>Toque em uma entrada para editar ou excluir</Text> : undefined}
      />
    </View>
  );
}

/* ---------------------------------------------------------------- CARTÕES */
export function Cartoes({
  dados,
  backend,
  tenta,
  mes,
  setMes,
  onCompra,
  onEditarCompra,
  onEditarCartao,
  onNovoCartao,
}: {
  dados: Dados;
  backend: Backend;
  tenta: Tenta;
  mes: string;
  setMes: (m: string) => void;
  onCompra: (cartaoId?: string) => void;
  onEditarCompra: (c: Compra) => void;
  onEditarCartao: (c: Cartao) => void;
  onNovoCartao: () => void;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  if (!dados.pessoalOk) return <AvisoSetup texto={SETUP} />;
  const filtrando = filtroAtivo(filtro);
  const achadas = filtrando
    ? dados.compras
        .filter((c) => passaFiltro(filtro, c.data, [c.descricao, dados.cartoes.find((x) => x.id === c.cartaoId)?.nome ?? '', catDe(c.categoria).nome]))
        .sort((a, b) => b.data.localeCompare(a.data))
    : [];

  const totalMesFatura = totalFatura(dados, mes);
  const proximas = Array.from({ length: 5 }, (_, i) => mudaMes(mes, i));
  const ativas = dados.compras.filter((c) => {
    const cartao = dados.cartoes.find((x) => x.id === c.cartaoId);
    if (!cartao) return false;
    if (c.recorrente) return true;
    const ultima = mudaMes(faturaInicial(c.data, cartao), c.parcelas - 1);
    return !faturaQuitada(ultima, cartao);
  });

  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
        {dados.cartoes.length > 0 && <FiltroBusca filtro={filtro} onChange={setFiltro} placeholder="Buscar compra (descrição, cartão ou categoria)…" />}
        {filtrando && (
          <View style={[s.card, { borderWidth: 2, borderColor: COR.main }]}>
            <Text style={{ color: COR.main, fontWeight: '800', marginBottom: 2 }}>Resultado do filtro</Text>
            <Text style={s.grande}>{brl(achadas.reduce((t, c) => t + c.valor, 0))}</Text>
            <Text style={[s.sub, { marginBottom: 6 }]}>
              {achadas.length} compra{achadas.length === 1 ? '' : 's'} (pela data da compra)
            </Text>
            {achadas.length === 0 && <Text style={s.sub}>Nenhuma compra com esse filtro.</Text>}
            {achadas.map((c) => (
              <Pressable key={c.id} style={[s.linha, { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }]} onPress={() => onEditarCompra(c)}>
                <View style={{ flex: 1 }}>
                  <Text style={s.txt}>
                    {catDe(c.categoria).emoji} {c.descricao}
                  </Text>
                  <Text style={s.sub}>
                    {isoParaBR(c.data)} · {dados.cartoes.find((x) => x.id === c.cartaoId)?.nome ?? 'Cartão'}
                    {c.recorrente ? ' · recorrente' : c.parcelas > 1 ? ` · ${c.parcelas}x` : ''}
                  </Text>
                </View>
                <Text style={s.txt}>{brl(c.valor)}{c.recorrente ? '/mês' : ''}</Text>
              </Pressable>
            ))}
            <Text style={[s.sub, { fontSize: 11, marginTop: 6 }]}>Toque numa compra para editar ou excluir. Limpe o filtro para ver os cartões.</Text>
          </View>
        )}
        {!filtrando && (
        <>
        <View style={s.card}>
          <Text style={s.sub}>Faturas de {mesLabel(mes)}</Text>
          <Text style={s.grande}>{brl(totalMesFatura)}</Text>
          <Text style={s.sub}>
            {dados.cartoes.length} {dados.cartoes.length === 1 ? 'cartão' : 'cartões'} · {ativas.length} compra{ativas.length === 1 ? '' : 's'} em andamento
          </Text>
        </View>

        <Pressable style={[s.btn, { backgroundColor: '#e0e7ff', flex: 0, flexBasis: 'auto', minHeight: 48, justifyContent: 'center', marginBottom: 12 }]} onPress={onNovoCartao}>
          <Text style={{ color: COR.main, fontWeight: '700' }}>＋ Novo cartão</Text>
        </Pressable>

        {dados.cartoes.length === 0 && (
          <Text style={[s.sub, { textAlign: 'center', marginVertical: 24 }]}>
            Nenhum cartão cadastrado. Toque no ＋ para cadastrar o primeiro e depois lançar as compras (à vista, parceladas ou recorrentes).
          </Text>
        )}

        {dados.cartoes.map((c) => {
          const itens = itensFatura(dados, mes, c.id);
          const fatura = itens.reduce((t, i) => t + i.valor, 0);
          const usado = limiteUsado(dados, c.id);
          const pct = c.limite > 0 ? usado / c.limite : 0;
          const ab = aberto === c.id;
          return (
            <View key={c.id} style={[s.card, { padding: 0, overflow: 'hidden' }]}>
              <Pressable onPress={() => setAberto(ab ? null : c.id)} style={{ backgroundColor: c.cor, padding: 16 }}>
                <View style={s.linha}>
                  <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>
                    💳 {c.nome} {c.final ? `•••• ${c.final}` : ''}
                  </Text>
                  <Text style={{ color: '#fff', opacity: 0.85 }}>{ab ? '▲' : '▼'}</Text>
                </View>
                <Text style={{ color: '#fff', opacity: 0.85, marginTop: 2 }}>
                  Fecha dia {c.fechamento} · Vence dia {c.vencimento}
                </Text>
                <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 8 }}>{brl(fatura)}</Text>
                <Text style={{ color: '#fff', opacity: 0.85 }}>fatura de {mesLabel(mes)}</Text>
              </Pressable>
              <View style={{ padding: 16 }}>
                {c.limite > 0 && (
                  <>
                    <View style={s.linha}>
                      <Text style={s.sub}>Limite comprometido</Text>
                      <Text style={s.sub}>
                        {brl(usado)} de {brl(c.limite)}
                      </Text>
                    </View>
                    <Barra pct={pct} cor={corOrc(pct)} />
                    <Text style={[s.sub, { marginTop: 4 }]}>Disponível: {brl(Math.max(c.limite - usado, 0))}</Text>
                  </>
                )}
                {ab && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={[s.sub, { marginBottom: 6 }]}>Lançamentos da fatura</Text>
                    {itens.length === 0 && <Text style={s.sub}>Nenhum lançamento nesta fatura.</Text>}
                    {itens.map((i) => (
                      <Pressable key={i.compra.id + i.mes} style={[s.linha, { paddingVertical: 6 }]} onPress={() => onEditarCompra(i.compra)}>
                        <Text style={[s.txt, { flex: 1 }]}>
                          {catDe(i.compra.categoria).emoji} {i.compra.descricao}
                          <Text style={s.sub}>{i.compra.recorrente ? '  · recorrente' : i.de > 1 ? `  · ${i.n}/${i.de}` : ''}</Text>
                        </Text>
                        <Text style={s.txt}>{brl(i.valor)}</Text>
                      </Pressable>
                    ))}
                    {itens.length > 0 && <Text style={[s.sub, { fontSize: 11, marginTop: 4 }]}>Toque em um lançamento para editar ou excluir</Text>}
                    <View style={[s.linha, { marginTop: 12, gap: 10 }]}>
                      <Pressable style={[s.btn, { backgroundColor: c.cor, paddingVertical: 10 }]} onPress={() => onCompra(c.id)}>
                        <Text style={{ color: '#fff', fontWeight: '700' }}>＋ Compra</Text>
                      </Pressable>
                      <Pressable style={[s.btn, { backgroundColor: '#e0e7ff', paddingVertical: 10 }]} onPress={() => onEditarCartao(c)}>
                        <Text style={{ color: COR.main, fontWeight: '700' }}>Editar cartão</Text>
                      </Pressable>
                      <Pressable
                        style={[s.btn, { backgroundColor: '#fee2e2', paddingVertical: 10 }]}
                        onPress={() => confirma(`Excluir o cartão "${c.nome}" e todas as compras dele?`, () => tenta(() => backend.delCartao(c.id)))}
                      >
                        <Text style={{ color: COR.ruim, fontWeight: '700' }}>Excluir cartão</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            </View>
          );
        })}

        {dados.cartoes.length > 0 && (
          <>
            <View style={s.card}>
              <Text style={[s.sub, { marginBottom: 8 }]}>Próximas faturas (todos os cartões)</Text>
              {proximas.map((m) => (
                <View key={m} style={[s.linha, { paddingVertical: 4 }]}>
                  <Text style={s.txt}>{mesLabel(m)}</Text>
                  <Text style={[s.valor, { margin: 0 }]}>{brl(totalFatura(dados, m))}</Text>
                </View>
              ))}
            </View>

            <View style={s.card}>
              <Text style={[s.sub, { marginBottom: 8 }]}>Compras parceladas e recorrentes em andamento</Text>
              {ativas.length === 0 && <Text style={s.sub}>Nenhuma compra em andamento.</Text>}
              {ativas.map((cp) => {
                const cartao = dados.cartoes.find((x) => x.id === cp.cartaoId) as Cartao;
                const inicio = faturaInicial(cp.data, cartao);
                let pagas = 0;
                for (let n = 1; n <= cp.parcelas; n++) if (faturaQuitada(mudaMes(inicio, n - 1), cartao)) pagas++;
                const restante = cp.recorrente ? 0 : Array.from({ length: cp.parcelas - pagas }, (_, k) => valorParcela(cp.valor, cp.parcelas, pagas + k + 1)).reduce((t, v) => t + v, 0);
                return (
                  <Pressable key={cp.id} style={{ paddingVertical: 8 }} onPress={() => onEditarCompra(cp)}>
                    <View style={s.linha}>
                      <Text style={[s.txt, { flex: 1 }]}>
                        {catDe(cp.categoria).emoji} {cp.descricao}
                      </Text>
                      <Text style={s.valor}>{brl(cp.recorrente ? cp.valor : valorParcela(cp.valor, cp.parcelas, 2))}{cp.recorrente ? '/mês' : ''}</Text>
                    </View>
                    <Text style={s.sub}>
                      {cartao.nome} ·{' '}
                      {cp.recorrente ? 'recorrente' : `${pagas}/${cp.parcelas} pagas · falta ${brl(restante)} · total ${brl(cp.valor)}`}
                    </Text>
                    {!cp.recorrente && <Barra pct={pagas / cp.parcelas} cor={COR.main} />}
                  </Pressable>
                );
              })}
              {ativas.length > 0 && <Text style={[s.sub, { fontSize: 11, marginTop: 6 }]}>Toque em uma compra para editar ou excluir</Text>}
            </View>
          </>
        )}
        </>
        )}
      </ScrollView>
    </View>
  );
}
