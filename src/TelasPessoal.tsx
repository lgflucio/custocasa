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
  sel,
  setSel,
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
  sel: string | null; // cartão escolhido (null = resumo de todos)
  setSel: (id: string | null) => void;
  onCompra: (cartaoId?: string) => void;
  onEditarCompra: (c: Compra) => void;
  onEditarCartao: (c: Cartao) => void;
  onNovoCartao: () => void;
}) {
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  if (!dados.pessoalOk) return <AvisoSetup texto={SETUP} />;

  const cartao = sel ? dados.cartoes.find((c) => c.id === sel) : undefined;
  const escopo = cartao ? [cartao] : dados.cartoes;
  const doCartao = (id: string) => dados.cartoes.find((x) => x.id === id);
  const filtrando = filtroAtivo(filtro);
  const achadas = filtrando
    ? dados.compras
        .filter((c) => (!cartao || c.cartaoId === cartao.id) && passaFiltro(filtro, c.data, [c.descricao, doCartao(c.cartaoId)?.nome ?? '', catDe(c.categoria).nome]))
        .sort((a, b) => b.data.localeCompare(a.data))
    : [];
  const itens = itensFatura(dados, mes, cartao?.id);
  const totalEscopo = itens.reduce((t, i) => t + i.valor, 0);
  const proximas = Array.from({ length: 5 }, (_, i) => mudaMes(mes, i));
  const ativas = dados.compras.filter((c) => {
    const ct = doCartao(c.cartaoId);
    if (!ct || (cartao && ct.id !== cartao.id)) return false;
    if (c.recorrente) return true;
    return !faturaQuitada(mudaMes(faturaInicial(c.data, ct), c.parcelas - 1), ct);
  });
  const etiqueta = (id: string) => {
    const ct = doCartao(id);
    return ct ? (
      <Text style={{ color: ct.cor, fontWeight: '700' }}>● {ct.nome}</Text>
    ) : null;
  };

  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
        {/* Escolha do cartão: Resumo (todos) ou um cartão só */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
          <Pressable onPress={() => setSel(null)} style={[s.chip, !cartao && { backgroundColor: COR.main, borderColor: COR.main }]}>
            <Text style={{ color: !cartao ? '#fff' : COR.txt, fontWeight: '700' }}>📊 Resumo</Text>
          </Pressable>
          {dados.cartoes.map((c) => (
            <Pressable key={c.id} onPress={() => setSel(c.id)} style={[s.chip, cartao?.id === c.id && { backgroundColor: c.cor, borderColor: c.cor }]}>
              <Text style={{ color: cartao?.id === c.id ? '#fff' : COR.txt, fontWeight: '700' }}>💳 {c.nome}</Text>
            </Pressable>
          ))}
          <Pressable onPress={onNovoCartao} style={[s.chip, { borderColor: COR.main }]}>
            <Text style={{ color: COR.main, fontWeight: '700' }}>＋ Novo cartão</Text>
          </Pressable>
        </ScrollView>

        {dados.cartoes.length === 0 && (
          <Text style={[s.sub, { textAlign: 'center', marginVertical: 24 }]}>
            Nenhum cartão cadastrado. Toque em "＋ Novo cartão" para cadastrar o primeiro e depois lançar as compras (à vista, parceladas ou recorrentes).
          </Text>
        )}

        {dados.cartoes.length > 0 && (
          <>
            {cartao ? (
              <View style={[s.card, { padding: 0, overflow: 'hidden' }]}>
                <View style={{ backgroundColor: cartao.cor, padding: 16 }}>
                  <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>
                    💳 {cartao.nome} {cartao.final ? `•••• ${cartao.final}` : ''}
                  </Text>
                  <Text style={{ color: '#fff', opacity: 0.85, marginTop: 2 }}>
                    Fecha dia {cartao.fechamento} · Vence dia {cartao.vencimento}
                  </Text>
                  <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 8 }}>{brl(totalEscopo)}</Text>
                  <Text style={{ color: '#fff', opacity: 0.85 }}>fatura de {mesLabel(mes)}</Text>
                </View>
                {cartao.limite > 0 &&
                  (() => {
                    const usado = limiteUsado(dados, cartao.id);
                    const pct = usado / cartao.limite;
                    return (
                      <View style={{ padding: 16 }}>
                        <View style={s.linha}>
                          <Text style={s.sub}>Limite comprometido</Text>
                          <Text style={s.sub}>
                            {brl(usado)} de {brl(cartao.limite)}
                          </Text>
                        </View>
                        <Barra pct={pct} cor={corOrc(pct)} />
                        <Text style={[s.sub, { marginTop: 4 }]}>Disponível: {brl(Math.max(cartao.limite - usado, 0))}</Text>
                      </View>
                    );
                  })()}
              </View>
            ) : (
              <View style={s.card}>
                <Text style={s.sub}>Faturas de {mesLabel(mes)} · todos os cartões</Text>
                <Text style={s.grande}>{brl(totalEscopo)}</Text>
                {dados.cartoes.map((c) => (
                  <Pressable key={c.id} style={[s.linha, { paddingVertical: 6 }]} onPress={() => setSel(c.id)}>
                    <Text style={s.txt}>
                      <Text style={{ color: c.cor }}>●</Text> {c.nome} {c.final ? `•••• ${c.final}` : ''}
                    </Text>
                    <Text style={[s.valor, { margin: 0 }]}>{brl(itensFatura(dados, mes, c.id).reduce((t, i) => t + i.valor, 0))}</Text>
                  </Pressable>
                ))}
                <Text style={[s.sub, { fontSize: 11, marginTop: 4 }]}>Toque num cartão para ver só ele e lançar compras nele.</Text>
              </View>
            )}

            <Pressable
              style={[s.btnBloco, { backgroundColor: cartao ? cartao.cor : COR.main, marginBottom: 12 }]}
              onPress={() => onCompra(cartao?.id)}
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>{cartao ? `＋ Lançar compra no ${cartao.nome}` : '＋ Lançar compra (escolher o cartão)'}</Text>
            </Pressable>

            <FiltroBusca filtro={filtro} onChange={setFiltro} placeholder="Buscar compra (descrição, cartão ou categoria)…" />

            {filtrando ? (
              <View style={[s.card, { borderWidth: 2, borderColor: COR.main }]}>
                <Text style={{ color: COR.main, fontWeight: '800', marginBottom: 2 }}>Resultado do filtro{cartao ? ` · ${cartao.nome}` : ''}</Text>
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
                        {isoParaBR(c.data)} · {etiqueta(c.cartaoId)}
                        {c.recorrente ? ' · recorrente' : c.parcelas > 1 ? ` · ${c.parcelas}x` : ''}
                      </Text>
                    </View>
                    <Text style={s.txt}>
                      {brl(c.valor)}
                      {c.recorrente ? '/mês' : ''}
                    </Text>
                  </Pressable>
                ))}
                <Text style={[s.sub, { fontSize: 11, marginTop: 6 }]}>Toque numa compra para editar ou excluir. Limpe o filtro para voltar à fatura.</Text>
              </View>
            ) : (
              <View style={s.card}>
                <Text style={[s.sub, { marginBottom: 6 }]}>
                  Lançamentos da fatura de {mesLabel(mes)}
                  {cartao ? ` · ${cartao.nome}` : ' · todos os cartões'}
                </Text>
                {itens.length === 0 && <Text style={s.sub}>Nenhum lançamento nesta fatura.</Text>}
                {itens.map((i) => (
                  <Pressable key={i.compra.id + i.mes} style={[s.linha, { paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }]} onPress={() => onEditarCompra(i.compra)}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.txt}>
                        {catDe(i.compra.categoria).emoji} {i.compra.descricao}
                        <Text style={s.sub}>{i.compra.recorrente ? '  · recorrente' : i.de > 1 ? `  · ${i.n}/${i.de}` : ''}</Text>
                      </Text>
                      <Text style={s.sub}>
                        {isoParaBR(i.compra.data)}
                        {!cartao ? ' · ' : ''}
                        {!cartao && etiqueta(i.compra.cartaoId)}
                      </Text>
                    </View>
                    <Text style={s.txt}>{brl(i.valor)}</Text>
                  </Pressable>
                ))}
                {itens.length > 0 && <Text style={[s.sub, { fontSize: 11, marginTop: 6 }]}>Toque em um lançamento para editar ou excluir</Text>}
              </View>
            )}

            {!filtrando && (
              <>
                <View style={s.card}>
                  <Text style={[s.sub, { marginBottom: 8 }]}>Próximas faturas{cartao ? ` · ${cartao.nome}` : ' (todos os cartões)'}</Text>
                  {proximas.map((m) => (
                    <View key={m} style={[s.linha, { paddingVertical: 4 }]}>
                      <Text style={s.txt}>{mesLabel(m)}</Text>
                      <Text style={[s.valor, { margin: 0 }]}>{brl(totalFatura(dados, m, cartao?.id))}</Text>
                    </View>
                  ))}
                </View>

                <View style={s.card}>
                  <Text style={[s.sub, { marginBottom: 8 }]}>Compras parceladas e recorrentes em andamento</Text>
                  {ativas.length === 0 && <Text style={s.sub}>Nenhuma compra em andamento.</Text>}
                  {ativas.map((cp) => {
                    const ct = doCartao(cp.cartaoId) as Cartao;
                    const inicio = faturaInicial(cp.data, ct);
                    let pagas = 0;
                    for (let n = 1; n <= cp.parcelas; n++) if (faturaQuitada(mudaMes(inicio, n - 1), ct)) pagas++;
                    const restante = cp.recorrente ? 0 : Array.from({ length: cp.parcelas - pagas }, (_, k) => valorParcela(cp.valor, cp.parcelas, pagas + k + 1)).reduce((t, v) => t + v, 0);
                    return (
                      <Pressable key={cp.id} style={{ paddingVertical: 8 }} onPress={() => onEditarCompra(cp)}>
                        <View style={s.linha}>
                          <Text style={[s.txt, { flex: 1 }]}>
                            {catDe(cp.categoria).emoji} {cp.descricao}
                          </Text>
                          <Text style={s.valor}>
                            {brl(cp.recorrente ? cp.valor : valorParcela(cp.valor, cp.parcelas, 2))}
                            {cp.recorrente ? '/mês' : ''}
                          </Text>
                        </View>
                        <Text style={s.sub}>
                          {etiqueta(cp.cartaoId)} · {cp.recorrente ? 'recorrente' : `${pagas}/${cp.parcelas} pagas · falta ${brl(restante)} · total ${brl(cp.valor)}`}
                        </Text>
                        {!cp.recorrente && <Barra pct={pagas / cp.parcelas} cor={COR.main} />}
                      </Pressable>
                    );
                  })}
                  {ativas.length > 0 && <Text style={[s.sub, { fontSize: 11, marginTop: 6 }]}>Toque em uma compra para editar ou excluir</Text>}
                </View>
              </>
            )}

            {cartao && (
              <View style={[s.linha, { gap: 10 }]}>
                <Pressable style={[s.btn, { backgroundColor: '#e0e7ff', paddingVertical: 10 }]} onPress={() => onEditarCartao(cartao)}>
                  <Text style={{ color: COR.main, fontWeight: '700' }}>Editar cartão</Text>
                </Pressable>
                <Pressable
                  style={[s.btn, { backgroundColor: '#fee2e2', paddingVertical: 10 }]}
                  onPress={() =>
                    confirma(`Excluir o cartão "${cartao.nome}" e todas as compras dele?`, () => {
                      setSel(null);
                      tenta(() => backend.delCartao(cartao.id));
                    })
                  }
                >
                  <Text style={{ color: COR.ruim, fontWeight: '700' }}>Excluir cartão</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
