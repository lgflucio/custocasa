import { useMemo, useState } from 'react';
import { FlatList, Image, Modal, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Backend } from './backend';
import { Conta, saldoDisponivel, faturasComoContas, contasAtrasadas, contasDoMes, fimDaFixa, entradasDoMes, itensFatura, totalFatura, totalMes, valorConta } from './core';
import { Category, Dados, Despesa, Meta, brl, catDe, CATEGORIAS as CATS, dataDaFixa, hojeISO, isoParaBR, mesDe, mesLabel, mudaMes, saldoDe } from './core';
import { FILTRO_VAZIO, Filtro, FiltroBusca, filtroAtivo, passaFiltro } from './Filtros';
import { AvisosPush } from './AvisosPush';
import { fotoDisponivel } from './fotoCasal';
import { compartilharConvite } from './convite';
import { analisarSaude, corNivel, emojiNivel } from './indicadoresSaude';
import { confirma } from './Forms';
import { COR, s } from './ui';

export type Logo = { emoji: string; cor: string };
type Tenta = (fn: () => Promise<void>) => Promise<void>;

export function NavMes({ mes, setMes }: { mes: string; setMes: (m: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [ano, setAno] = useState(Number(mes.slice(0, 4)));
  const atual = mesDe(hojeISO());
  const escolhe = (m: string) => {
    setMes(m);
    setAberto(false);
  };
  return (
    <View style={[s.linha, { paddingHorizontal: 16, paddingTop: 8 }]}>
      <Pressable onPress={() => setMes(mudaMes(mes, -1))} style={s.seta} accessibilityLabel="Mês anterior">
        <Text style={s.setaTxt}>‹</Text>
      </Pressable>
      <Pressable
        onPress={() => {
          setAno(Number(mes.slice(0, 4)));
          setAberto(true);
        }}
        accessibilityLabel="Escolher mês e ano"
      >
        <Text style={s.mes}>{mesLabel(mes)} ▾</Text>
      </Pressable>
      <Pressable onPress={() => setMes(mudaMes(mes, 1))} style={s.seta} accessibilityLabel="Próximo mês">
        <Text style={s.setaTxt}>›</Text>
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={[s.fundoModal, { justifyContent: 'center', padding: 20 }]} onPress={() => setAberto(false)}>
          <Pressable style={[s.card, { width: '100%', maxWidth: 380, marginBottom: 0 }]} onPress={() => {}}>
            <View style={s.linha}>
              <Pressable onPress={() => setAno(ano - 1)} style={s.seta} accessibilityLabel="Ano anterior">
                <Text style={s.setaTxt}>‹</Text>
              </Pressable>
              <Text style={s.mes}>{ano}</Text>
              <Pressable onPress={() => setAno(ano + 1)} style={s.seta} accessibilityLabel="Próximo ano">
                <Text style={s.setaTxt}>›</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => escolhe(m)}
                  style={{ width: '31%', alignItems: 'center', paddingVertical: 12, borderRadius: 12, backgroundColor: m === mes ? COR.main : m === atual ? '#e0e7ff' : '#f1f5f9' }}
                >
                  <Text style={{ color: m === mes ? '#fff' : COR.txt, fontWeight: '600' }}>{mesLabel(m, true)}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => escolhe(atual)} style={{ marginTop: 14, alignItems: 'center' }}>
              <Text style={{ color: COR.main, fontWeight: '700' }}>Ir para o mês atual ({mesLabel(atual)})</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const somaMes = (d: Dados, mes: string) => totalMes(d, mes);

export function Barra({ pct, cor }: { pct: number; cor: string }) {
  return (
    <View style={s.barraFundo}>
      <View style={[s.barra, { width: `${Math.min(Math.max(pct, 0), 1) * 100}%`, backgroundColor: cor }]} />
    </View>
  );
}

export const corOrc = (pct: number) => (pct > 1 ? COR.ruim : pct > 0.8 ? COR.aviso : COR.bom);

/* ---------------------------------------------------------------- INÍCIO */
export function Inicio({
  dados,
  logo,
  foto,
  fundo,
  onFoto,
  onRemoverFoto,
  nomeCasa,
  ir,
  onNovaDespesa,
  mes,
  setMes,
}: {
  dados: Dados;
  logo: Logo;
  foto?: string;
  fundo?: string;
  onFoto: (id?: string) => void;
  onRemoverFoto: (id?: string) => void;
  nomeCasa?: string;
  ir: (t: string) => void;
  onNovaDespesa: () => void;
  mes: string;
  setMes: (m: string) => void;
}) {
  const atual = mesDe(hojeISO()); // mês de hoje (para alertas e meses futuros)
  const total = somaMes(dados, mes);
  const pct = dados.orcamento > 0 ? total / dados.orcamento : 0;
  const vencendo = useMemo(() => {
    const hoje = new Date();
    if (mes !== atual) return [];
    return dados.fixas
      .map((f) => ({ f, diasAte: Number(dataDaFixa(atual, f.dia).slice(8)) - hoje.getDate() }))
      .filter((x) => x.diasAte >= 0 && x.diasAte <= 7)
      .sort((a, b) => a.diasAte - b.diasAte);
  }, [dados.fixas, atual, mes]);
  const futuros = useMemo(() => {
    const ms = Array.from(new Set(dados.despesas.map((d) => mesDe(d.data)).filter((m) => m > atual))).sort();
    return ms.map((m) => ({ m, n: dados.despesas.filter((d) => mesDe(d.data) === m).length }));
  }, [dados.despesas, atual]);
  const atrasadas = contasAtrasadas(dados);
  const atrasadasVal = atrasadas.reduce((t, c) => t + c.previsto, 0);
  const entradasMes = entradasDoMes(dados, mes);
  const saldoMes = saldoDisponivel(dados, mes);
  const faturaMes = totalFatura(dados, mes);
  const guardado = dados.metas.reduce((t, m) => t + saldoDe(dados.movs, m.id), 0);

  return (
    <View style={{ flex: 1 }}>
    {!!fundo && (
      <>
        <Image source={{ uri: fundo }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} />
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(241,245,249,0.78)' }} />
      </>
    )}
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
      <View style={{ alignItems: 'center', marginBottom: 4 }}>
        <Pressable onPress={fotoDisponivel ? () => onFoto() : undefined} accessibilityLabel="Foto do casal">
          {foto ? (
            <Image source={{ uri: foto }} style={{ width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: '#fff' }} />
          ) : (
            <View style={{ width: 88, height: 88, borderRadius: 26, backgroundColor: logo.cor, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 48 }}>{logo.emoji}</Text>
            </View>
          )}
        </Pressable>
        <Text style={{ fontSize: 26, fontWeight: '800', color: COR.txt, marginTop: 10 }}>CustoCasa</Text>
        {!!nomeCasa && <Text style={s.sub}>{nomeCasa}</Text>}
        {fotoDisponivel && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 4 }}>
            <Pressable onPress={() => onFoto()}>
              <Text style={{ color: COR.main, fontSize: 12, fontWeight: '700' }}>{foto ? '📷 Trocar foto do casal' : '📷 Adicionar foto do casal'}</Text>
            </Pressable>
            {!!foto && (
              <Pressable onPress={() => onRemoverFoto()}>
                <Text style={{ color: COR.sub, fontSize: 12 }}>Remover</Text>
              </Pressable>
            )}
            <Pressable onPress={() => onFoto('foto:fundo')}>
              <Text style={{ color: COR.main, fontSize: 12, fontWeight: '700' }}>{fundo ? '🖼️ Trocar plano de fundo' : '🖼️ Plano de fundo'}</Text>
            </Pressable>
            {!!fundo && (
              <Pressable onPress={() => onRemoverFoto('foto:fundo')}>
                <Text style={{ color: COR.sub, fontSize: 12 }}>Sem fundo</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
      <View style={{ marginHorizontal: -16, marginBottom: 8 }}>
        <NavMes mes={mes} setMes={setMes} />
      </View>

      {dados.pessoalOk && (() => {
        const sa = analisarSaude(dados, mes);
        return sa.indicadores.length ? (
          <Pressable onPress={() => ir('saude')} style={[s.card, { borderLeftWidth: 5, borderLeftColor: corNivel(sa.geral), paddingVertical: 12 }]}>
            <View style={s.linha}>
              <Text style={{ fontWeight: '800', color: corNivel(sa.geral) }}>
                {emojiNivel(sa.geral)} Saúde financeira: {sa.titulo}
              </Text>
              <Text style={{ color: COR.main, fontWeight: '700' }}>ver ›</Text>
            </View>
            <Text style={[s.sub, { marginTop: 2 }]}>{sa.resumo}</Text>
          </Pressable>
        ) : null;
      })()}

      {dados.pessoalOk ? (
        <View style={[s.card, { paddingVertical: 20 }]}>
          <Text style={s.sub}>Saldo de {mesLabel(mes)}</Text>
          <Text style={{ fontSize: 42, fontWeight: '800', marginVertical: 4, color: saldoMes >= 0 ? COR.bom : COR.ruim }}>
            {saldoMes < 0 ? '−' : ''}
            {brl(Math.abs(saldoMes))}
          </Text>
          <Text style={s.sub}>
            {mes > atual ? 'Previsto: ' : ''}entradas − saídas − caixinhas
          </Text>
          {entradasMes > 0 && <Barra pct={total / entradasMes} cor={total > entradasMes ? COR.ruim : COR.bom} />}
          {dados.orcamento > 0 && (
            <Text style={[s.sub, { marginTop: 6 }]}>
              {pct > 1 ? `Estourou o orçamento em ${brl(total - dados.orcamento)}` : `Restam ${brl(dados.orcamento - total)} do orçamento de ${brl(dados.orcamento)}`}
            </Text>
          )}
        </View>
      ) : (
        <Pressable style={s.card} onPress={() => ir('relatorios')}>
          <Text style={s.sub}>{mesLabel(mes)} · {mes === atual ? 'gasto até agora' : mes > atual ? 'previsto no mês' : 'total gasto no mês'}</Text>
          <Text style={s.grande}>{brl(total)}</Text>
          {dados.orcamento > 0 ? (
            <>
              <Barra pct={pct} cor={corOrc(pct)} />
              <Text style={[s.sub, { marginTop: 4 }]}>
                {pct > 1 ? `Estourou o orçamento em ${brl(total - dados.orcamento)}` : `Restam ${brl(dados.orcamento - total)} do orçamento de ${brl(dados.orcamento)}`}
              </Text>
            </>
          ) : (
            <Text style={s.sub}>Defina um orçamento mensal em Relatórios</Text>
          )}
        </Pressable>
      )}

      {dados.pessoalOk && atrasadas.length > 0 && (
        <Pressable
          style={[s.card, { borderLeftWidth: 4, borderLeftColor: COR.ruim, paddingVertical: 10, marginBottom: 8 }]}
          onPress={() => ir('contas')}
        >
          <Text style={{ color: COR.ruim, fontWeight: '700', fontSize: 13 }}>
            ⚠️ {atrasadas.length} conta{atrasadas.length > 1 ? 's' : ''} atrasada{atrasadas.length > 1 ? 's' : ''} · {brl(atrasadasVal)}
          </Text>
          <Text style={[s.sub, { fontSize: 12 }]}>{atrasadas.slice(0, 3).map((c) => c.nome).join(', ')}{atrasadas.length > 3 ? '…' : ''} — toque para ver</Text>
        </Pressable>
      )}

      {dados.pessoalOk && (
        <>
          <View style={[s.linha, { gap: 8, alignItems: 'stretch', marginBottom: 8 }]}>
            <Pressable style={[s.card, { flex: 1, padding: 12, marginBottom: 0 }]} onPress={() => ir('entradas')}>
              <Text style={[s.sub, { fontSize: 12 }]}>💵 Entradas</Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: COR.bom, marginTop: 2 }}>{brl(entradasMes)}</Text>
            </Pressable>
            <Pressable style={[s.card, { flex: 1, padding: 12, marginBottom: 0 }]} onPress={() => ir('saidas')}>
              <Text style={[s.sub, { fontSize: 12 }]}>🧾 Despesas</Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: COR.txt, marginTop: 2 }}>{brl(total - faturaMes)}</Text>
            </Pressable>
          </View>
          <View style={[s.linha, { gap: 8, alignItems: 'stretch' }]}>
            <Pressable style={[s.card, { flex: 1, padding: 12 }]} onPress={() => ir('cartoes')}>
              <Text style={[s.sub, { fontSize: 12 }]}>💳 Fatura de {mesLabel(mes, true)}</Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: COR.txt, marginTop: 2 }}>{brl(faturaMes)}</Text>
            </Pressable>
            {dados.metasOk && (
              <Pressable style={[s.card, { flex: 1, padding: 12 }]} onPress={() => ir('caixinhas')}>
                <Text style={[s.sub, { fontSize: 12 }]}>🐷 Caixinhas</Text>
                <Text style={{ fontSize: 15, fontWeight: '700', color: COR.txt, marginTop: 2 }}>{brl(guardado)}</Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      {!dados.pessoalOk && vencendo.length > 0 && (
        <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: COR.aviso }]}>
          <Text style={[s.sub, { marginBottom: 6 }]}>⏰ Contas que vencem nos próximos 7 dias</Text>
          {vencendo.map(({ f, diasAte }) => (
            <View key={f.id} style={s.linha}>
              <Text style={s.txt}>{f.descricao}</Text>
              <Text style={s.sub}>
                {diasAte === 0 ? 'hoje' : diasAte === 1 ? 'amanhã' : `em ${diasAte} dias`} · {brl(f.valor)}
              </Text>
            </View>
          ))}
        </View>
      )}

      {futuros.map(({ m, n }) => (
        <Pressable key={m} style={[s.card, { borderLeftWidth: 4, borderLeftColor: COR.main }]} onPress={() => ir('despesas:' + m)}>
          <Text style={s.txt}>
            📅 {n} despesa{n > 1 ? 's' : ''} em {mesLabel(m)} — toque para ver
          </Text>
        </Pressable>
      ))}

      {dados.metasOk && !dados.pessoalOk && (
        <Pressable style={s.card} onPress={() => ir('caixinhas')}>
          <Text style={s.sub}>🐷 Caixinhas</Text>
          {dados.metas.length === 0 ? (
            <Text style={s.txt}>Crie uma caixinha para juntar dinheiro para um objetivo.</Text>
          ) : (
            <>
              <Text style={s.valor}>{brl(guardado)} guardados</Text>
              {dados.metas.slice(0, 3).map((m) => {
                const sd = saldoDe(dados.movs, m.id);
                return (
                  <View key={m.id} style={{ marginTop: 6 }}>
                    <View style={s.linha}>
                      <Text style={s.txt}>
                        {m.emoji} {m.nome}
                      </Text>
                      <Text style={s.sub}>{Math.round((sd / m.alvo) * 100)}%</Text>
                    </View>
                    <Barra pct={sd / m.alvo} cor={sd >= m.alvo ? COR.bom : COR.main} />
                  </View>
                );
              })}
            </>
          )}
        </Pressable>
      )}

      <View style={[s.linha, { gap: 10 }]}>
        <Pressable style={[s.btn, { backgroundColor: COR.main }]} onPress={onNovaDespesa}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>＋ Nova despesa</Text>
        </Pressable>
        <Pressable style={[s.btn, { backgroundColor: '#e0e7ff' }]} onPress={() => ir('caixinhas')}>
          <Text style={{ color: COR.main, fontWeight: '700' }}>🐷 Caixinhas</Text>
        </Pressable>
      </View>
    </ScrollView>
    </View>
  );
}

/* -------------------------------------------------------------- DESPESAS */
export function Despesas({ dados, mes, setMes, onEditar }: { dados: Dados; backend: Backend; tenta: Tenta; mes: string; setMes: (m: string) => void; onEditar: (d: Despesa) => void }) {
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  const ativo = filtroAtivo(filtro);
  const doMes = useMemo(
    () =>
      dados.despesas
        .filter((d) => (ativo ? passaFiltro(filtro, d.data, [d.descricao, catDe(d.categoria).nome]) : mesDe(d.data) === mes))
        .sort((a, b) => b.data.localeCompare(a.data)),
    [dados.despesas, mes, filtro, ativo]
  );
  const total = doMes.reduce((t, d) => t + d.valor, 0);
  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <FlatList
        data={doMes}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListHeaderComponent={
          <>
            <View style={s.card}>
              <Text style={s.sub}>{ativo ? `Resultado do filtro · ${doMes.length} despesa${doMes.length === 1 ? '' : 's'}` : 'Total do mês'}</Text>
              <Text style={s.grande}>{brl(total)}</Text>
            </View>
            <FiltroBusca filtro={filtro} onChange={setFiltro} placeholder="Buscar despesa (descrição ou categoria)…" />
          </>
        }
        ListEmptyComponent={<Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>{ativo ? 'Nenhuma despesa encontrada com esse filtro.' : 'Nenhuma despesa neste mês.'}</Text>}
        renderItem={({ item }) => {
          const c = catDe(item.categoria);
          return (
            <Pressable style={[s.card, s.linha]} onPress={() => onEditar(item)}>
              <View style={{ flex: 1 }}>
                <Text style={s.txt}>
                  {c.emoji} {item.descricao}
                </Text>
                <Text style={s.sub}>
                  {isoParaBR(item.data)} · {c.nome}
                  {item.fixa ? ' · fixa' : ''}
                </Text>
              </View>
              <Text style={s.valor}>{brl(item.valor)}</Text>
            </Pressable>
          );
        }}
        ListFooterComponent={doMes.length ? <Text style={[s.sub, { textAlign: 'center' }]}>Toque em uma despesa para editar ou excluir</Text> : undefined}
      />
    </View>
  );
}

/* ----------------------------------------------------------------- FIXAS */
export function Fixas({ dados, backend, tenta }: { dados: Dados; backend: Backend; tenta: Tenta }) {
  const atualMes = mesDe(hojeISO());
  const encerrada = (id: string) => {
    const fim = fimDaFixa(dados, id);
    return fim && fim <= atualMes ? fim : undefined;
  };
  const total = dados.fixas.filter((f) => !encerrada(f.id)).reduce((t, f) => t + f.valor, 0);
  return (
    <FlatList
      data={[...dados.fixas].sort((a, b) => a.dia - b.dia)}
      keyExtractor={(f) => f.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      ListHeaderComponent={
        <>
          <View style={s.card}>
            <Text style={s.sub}>Total de contas fixas por mês</Text>
            <Text style={s.grande}>{brl(total)}</Text>
          </View>
          <Text style={[s.sub, { marginBottom: 12 }]}>Elas entram sozinhas nas despesas do mês assim que você abre o app.</Text>
        </>
      }
      ListEmptyComponent={<Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>Nenhuma conta fixa cadastrada.</Text>}
      renderItem={({ item }) => {
        const c = catDe(item.categoria);
        const excluir = () => confirma('Excluir esta conta fixa? (as despesas já lançadas continuam)', () => tenta(() => backend.delFixa(item.id)));
        return (
          <Pressable style={[s.card, s.linha]} onLongPress={excluir} onPress={() => Platform.OS === 'web' && excluir()}>
            <View style={{ flex: 1 }}>
              <Text style={s.txt}>
                {c.emoji} {item.descricao}
              </Text>
              <Text style={s.sub}>
                todo dia {item.dia}
                {encerrada(item.id) ? ` · encerrada em ${mesLabel(encerrada(item.id)!, true)}` : fimDaFixa(dados, item.id) ? ` · até ${mesLabel(mudaMes(fimDaFixa(dados, item.id)!, -1), true)}` : ''}
              </Text>
            </View>
            <Text style={s.valor}>{brl(item.valor)}</Text>
          </Pressable>
        );
      }}
    />
  );
}

/* ------------------------------------------------------------ CAIXINHAS */
function mesesAte(prazo: string) {
  const dias = (new Date(prazo + 'T00:00:00').getTime() - new Date(hojeISO() + 'T00:00:00').getTime()) / 86400000;
  return Math.max(1, Math.ceil(dias / 30.4));
}

export function Caixinhas({
  dados,
  backend,
  tenta,
  onMov,
}: {
  dados: Dados;
  backend: Backend;
  tenta: Tenta;
  onMov: (m: Meta, tipo: 'deposito' | 'retirada') => void;
}) {
  const [aberta, setAberta] = useState<string | null>(null);
  const guardado = dados.metas.reduce((t, m) => t + saldoDe(dados.movs, m.id), 0);

  if (!dados.metasOk)
    return (
      <View style={{ padding: 20 }}>
        <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: COR.aviso }]}>
          <Text style={s.titulo}>Falta ativar as Caixinhas</Text>
          <Text style={s.txt}>
            As tabelas das caixinhas ainda não existem no seu Supabase. Rode o arquivo supabase/caixinhas.sql no SQL Editor (uma vez) e recarregue o app.
          </Text>
        </View>
      </View>
    );

  return (
    <FlatList
      data={dados.metas}
      keyExtractor={(m) => m.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      ListHeaderComponent={
        <View style={s.card}>
          <Text style={s.sub}>Total guardado em todas as caixinhas</Text>
          <Text style={s.grande}>{brl(guardado)}</Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={[s.sub, { textAlign: 'center', marginTop: 30 }]}>
          Nenhuma caixinha ainda. Toque no ＋ para criar uma (ex.: Viagem, Reserva de emergência, Carro).
        </Text>
      }
      renderItem={({ item: m }) => {
        const sd = saldoDe(dados.movs, m.id);
        const pct = sd / m.alvo;
        const falta = Math.max(m.alvo - sd, 0);
        const histor = dados.movs.filter((x) => x.metaId === m.id).sort((a, b) => b.data.localeCompare(a.data));
        const sugestao = m.prazo && falta > 0 ? falta / mesesAte(m.prazo) : 0;
        return (
          <View style={s.card}>
            <Pressable onPress={() => setAberta(aberta === m.id ? null : m.id)}>
              <View style={s.linha}>
                <Text style={[s.valor, { fontSize: 18, flex: 1 }]}>
                  {m.emoji} {m.nome}
                </Text>
                <Text style={[s.valor, { color: pct >= 1 ? COR.bom : COR.main }]}>{Math.round(pct * 100)}%</Text>
              </View>
              <Barra pct={pct} cor={pct >= 1 ? COR.bom : COR.main} />
              <Text style={[s.txt, { marginTop: 6 }]}>
                {brl(sd)} <Text style={s.sub}>de {brl(m.alvo)}</Text>
              </Text>
              {pct >= 1 ? (
                <Text style={{ color: COR.bom, fontWeight: '700', marginTop: 2 }}>🎉 Meta atingida!</Text>
              ) : (
                <Text style={s.sub}>
                  Faltam {brl(falta)}
                  {m.prazo ? ` · prazo ${isoParaBR(m.prazo)} · guarde ${brl(sugestao)}/mês` : ''}
                </Text>
              )}
            </Pressable>

            <View style={[s.linha, { marginTop: 10 }]}>
              <Pressable style={[s.btn, { backgroundColor: COR.bom, paddingVertical: 10 }]} onPress={() => onMov(m, 'deposito')}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>＋ Guardar</Text>
              </Pressable>
              <Pressable
                style={[s.btn, { backgroundColor: sd > 0 ? '#fee2e2' : '#f1f5f9', paddingVertical: 10 }]}
                disabled={sd <= 0}
                onPress={() => onMov(m, 'retirada')}
              >
                <Text style={{ color: sd > 0 ? COR.ruim : COR.sub, fontWeight: '700' }}>− Retirar</Text>
              </Pressable>
            </View>

            {aberta === m.id && (
              <View style={{ marginTop: 12 }}>
                <Text style={[s.sub, { marginBottom: 4 }]}>Histórico</Text>
                {histor.length === 0 && <Text style={s.sub}>Nenhuma movimentação ainda.</Text>}
                {histor.map((x) => (
                  <Pressable
                    key={x.id}
                    style={[s.linha, { paddingVertical: 4 }]}
                    onLongPress={() => confirma('Excluir esta movimentação?', () => tenta(() => backend.delMov(x.id)))}
                    onPress={() => Platform.OS === 'web' && confirma('Excluir esta movimentação?', () => tenta(() => backend.delMov(x.id)))}
                  >
                    <Text style={s.sub}>{isoParaBR(x.data)}</Text>
                    <Text style={{ color: x.valor > 0 ? COR.bom : COR.ruim, fontWeight: '600' }}>
                      {x.valor > 0 ? '+' : '−'} {brl(Math.abs(x.valor))}
                    </Text>
                  </Pressable>
                ))}
                {histor.length > 0 && <Text style={[s.sub, { fontSize: 11 }]}>Segure (ou clique, na web) uma linha para excluir</Text>}
                <Pressable
                  style={{ marginTop: 10 }}
                  onPress={() => confirma(`Excluir a caixinha "${m.nome}" e todo o histórico dela?`, () => tenta(() => backend.delMeta(m.id)))}
                >
                  <Text style={{ color: COR.ruim }}>Excluir esta caixinha</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      }}
    />
  );
}

/* ------------------------------------------------------------ RELATÓRIOS */
export function Relatorios({ dados, mes, setMes, onOrcamento }: { dados: Dados; mes: string; setMes: (m: string) => void; onOrcamento: () => void }) {
  const [catAberta, setCatAberta] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  const doMes = dados.despesas.filter((d) => mesDe(d.data) === mes);
  const avulsas = doMes.reduce((t, d) => t + d.valor, 0);
  const contas = contasDoMes(dados, mes);
  const contasTotal = contas.reduce((t, c) => t + valorConta(c), 0);
  const cartaoTotal = totalFatura(dados, mes);
  const total = avulsas + contasTotal + cartaoTotal;
  const itensCartao = itensFatura(dados, mes);
  const entradas = entradasDoMes(dados, mes);
  const porCat = CATS.map((c) => ({
    c,
    v:
      doMes.filter((d) => d.categoria === c.id).reduce((t, d) => t + d.valor, 0) +
      contas.filter((x) => x.categoria === c.id).reduce((t, x) => t + valorConta(x), 0) +
      itensCartao.filter((i) => i.compra.categoria === c.id).reduce((t, i) => t + i.valor, 0),
  }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v);
  const ultimos = useMemo(() => {
    const meses = Array.from({ length: 6 }, (_, i) => mudaMes(mes, i - 5));
    const vals = meses.map((m) => somaMes(dados, m));
    return { meses, vals, max: Math.max(...vals, 1) };
  }, [dados, mes]);
  const pct = dados.orcamento > 0 ? total / dados.orcamento : 0;

  // Itens (um a um) de uma categoria no mês: avulsas + contas + lançamentos de cartão
  const itensDaCat = (id: string) =>
    [
      ...doMes.filter((d) => d.categoria === id).map((d) => ({ key: 'd' + d.id, data: d.data, nome: d.descricao, valor: d.valor, origem: 'Despesa avulsa' })),
      ...contas.filter((x) => x.categoria === id).map((x) => ({ key: 'c' + x.id, data: x.vencimento, nome: x.nome, valor: valorConta(x), origem: x.pago ? 'Conta · paga' : 'Conta · em aberto' })),
      ...itensCartao
        .filter((i) => i.compra.categoria === id)
        .map((i) => ({
          key: 'f' + i.compra.id + i.mes,
          data: i.compra.data,
          nome: i.compra.descricao,
          valor: i.valor,
          origem: `${dados.cartoes.find((c) => c.id === i.compra.cartaoId)?.nome ?? 'Cartão'}${i.compra.recorrente ? ' · recorrente' : i.de > 1 ? ` · ${i.n}/${i.de}` : ''}`,
        })),
    ].sort((a, b) => b.data.localeCompare(a.data));

  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        <View style={s.card}>
          <Text style={s.sub}>Total gasto no mês</Text>
          <Text style={s.grande}>{brl(total)}</Text>
          <Text style={s.sub}>
            Contas: {brl(contasTotal)} · Cartões: {brl(cartaoTotal)} · Avulsas: {brl(avulsas)}
          </Text>
          <View style={[s.linha, { marginTop: 8 }]}>
            <Text style={s.sub}>Entradas: {brl(entradas)}</Text>
            <Text style={{ fontWeight: '700', color: entradas - total >= 0 ? COR.bom : COR.ruim }}>
              Saldo: {entradas - total < 0 ? '−' : ''}
              {brl(Math.abs(entradas - total))}
            </Text>
          </View>
        </View>

        <Pressable style={s.card} onPress={onOrcamento}>
          <Text style={s.sub}>Orçamento mensal (toque para editar)</Text>
          {dados.orcamento > 0 ? (
            <>
              <Text style={[s.valor, { color: pct > 1 ? COR.ruim : COR.txt }]}>
                {brl(total)} de {brl(dados.orcamento)}
              </Text>
              <Barra pct={pct} cor={corOrc(pct)} />
              <Text style={s.sub}>{pct > 1 ? `Estourou em ${brl(total - dados.orcamento)}` : `Restam ${brl(dados.orcamento - total)}`}</Text>
            </>
          ) : (
            <Text style={s.valor}>Definir orçamento</Text>
          )}
        </Pressable>

        <View style={s.card}>
          <Text style={[s.sub, { marginBottom: 10 }]}>Últimos 6 meses</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
            {ultimos.meses.map((m, i) => (
              <Pressable key={m} onPress={() => setMes(m)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <Text style={{ fontSize: 10, color: COR.sub }}>{ultimos.vals[i] > 0 ? Math.round(ultimos.vals[i]) : ''}</Text>
                <View style={{ width: '70%', height: Math.max((ultimos.vals[i] / ultimos.max) * 90, 2), borderRadius: 4, backgroundColor: m === mes ? COR.main : '#c7d2fe' }} />
                <Text style={{ fontSize: 11, color: m === mes ? COR.main : COR.sub, marginTop: 4 }}>{mesLabel(m, true)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={s.card}>
          <Text style={[s.sub, { marginBottom: 8 }]}>Por categoria (toque para ver item a item)</Text>
          {porCat.length === 0 && <Text style={s.sub}>Nenhuma despesa neste mês.</Text>}
          {porCat.map(({ c, v }) => {
            const aberta = catAberta === c.id;
            const itens = aberta ? itensDaCat(c.id).filter((it) => passaFiltro(filtro, it.data, [it.nome, it.origem])) : [];
            return (
              <View key={c.id} style={{ marginBottom: 12 }}>
                <Pressable
                  onPress={() => {
                    setCatAberta(aberta ? null : c.id);
                    setFiltro(FILTRO_VAZIO);
                  }}
                >
                  <View style={s.linha}>
                    <Text style={s.txt}>
                      {c.emoji} {c.nome} {aberta ? '▲' : '▼'}
                    </Text>
                    <Text style={s.txt}>{brl(v)}</Text>
                  </View>
                  <Barra pct={v / total} cor={c.cor} />
                </Pressable>
                {aberta && (
                  <View style={{ marginTop: 8 }}>
                    <FiltroBusca filtro={filtro} onChange={setFiltro} placeholder={`Buscar em ${c.nome}…`} />
                    {itens.length === 0 && <Text style={s.sub}>Nenhum item encontrado.</Text>}
                    {itens.map((it) => (
                      <View key={it.key} style={[s.linha, { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.txt}>{it.nome}</Text>
                          <Text style={s.sub}>
                            {isoParaBR(it.data)} · {it.origem}
                          </Text>
                        </View>
                        <Text style={s.txt}>{brl(it.valor)}</Text>
                      </View>
                    ))}
                    {itens.length > 0 && (
                      <Text style={[s.sub, { textAlign: 'right', marginTop: 6 }]}>
                        {itens.length} ite{itens.length === 1 ? 'm' : 'ns'} · {brl(itens.reduce((t, it) => t + it.valor, 0))}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ TODAS AS DESPESAS DO MÊS */
type LinhaSaida = { key: string; data: string; nome: string; valor: number; extra?: string; cor?: string; onPress?: () => void };

export function Saidas({
  dados,
  mes,
  setMes,
  onEditarDespesa,
  onBaixa,
  ir,
}: {
  dados: Dados;
  mes: string;
  setMes: (m: string) => void;
  onEditarDespesa: (d: Despesa) => void;
  onBaixa: (c: Conta) => void;
  ir: (t: string) => void;
}) {
  const hoje = hojeISO();
  const statusConta = (c: Conta) => (c.pago ? { extra: '✓ paga', cor: COR.bom } : c.vencimento < hoje ? { extra: 'atrasada', cor: COR.ruim } : { extra: 'em aberto', cor: COR.sub });
  const avulsas: LinhaSaida[] = dados.despesas
    .filter((d) => mesDe(d.data) === mes)
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((d) => ({ key: 'd' + d.id, data: d.data, nome: `${catDe(d.categoria).emoji} ${d.descricao}`, valor: d.valor, onPress: () => onEditarDespesa(d) }));
  const contas: LinhaSaida[] = contasDoMes(dados, mes)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
    .map((c) => ({ key: 'c' + c.id, data: c.vencimento, nome: `${catDe(c.categoria).emoji} ${c.nome}`, valor: valorConta(c), ...statusConta(c), onPress: () => onBaixa(c) }));
  const faturas: LinhaSaida[] = faturasComoContas(dados, mes).map((c) => ({ key: 'f' + c.id, data: c.vencimento, nome: `💳 ${c.nome}`, valor: valorConta(c), ...statusConta(c), onPress: () => onBaixa(c) }));
  const caixinhas: LinhaSaida[] = dados.movs
    .filter((m) => mesDe(m.data) === mes)
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((m) => {
      const meta = dados.metas.find((x) => x.id === m.metaId);
      return { key: 'm' + m.id, data: m.data, nome: `${meta?.emoji ?? '🐷'} ${meta?.nome ?? 'Caixinha'}`, valor: m.valor, extra: m.valor >= 0 ? 'guardado' : 'retirado', cor: COR.sub, onPress: () => ir('caixinhas') };
    });
  const soma = (l: LinhaSaida[]) => l.reduce((t, x) => t + x.valor, 0);
  const total = soma(avulsas) + soma(contas) + soma(faturas);
  const secoes = [
    { titulo: '🧾 Despesas avulsas', linhas: avulsas, soma: soma(avulsas), vazio: 'Nenhuma despesa avulsa neste mês.' },
    { titulo: '✅ Contas do mês', linhas: contas, soma: soma(contas), vazio: 'Nenhuma conta neste mês.' },
    { titulo: '💳 Faturas de cartão', linhas: faturas, soma: soma(faturas), vazio: 'Nenhuma fatura neste mês.' },
  ];
  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
        <View style={s.card}>
          <Text style={s.sub}>Total de despesas · {mesLabel(mes)}</Text>
          <Text style={s.grande}>{brl(total)}</Text>
          <Text style={[s.sub, { fontSize: 12 }]}>despesas avulsas + contas do mês + faturas de cartão</Text>
        </View>
        {[...secoes, { titulo: '🐷 Caixinhas (já descontadas do saldo)', linhas: caixinhas, soma: soma(caixinhas), vazio: 'Nenhum movimento de caixinha neste mês.' }].map((sec) => (
          <View key={sec.titulo} style={{ marginBottom: 14 }}>
            <View style={[s.linha, { marginBottom: 6 }]}>
              <Text style={[s.txt, { fontWeight: '700' }]}>{sec.titulo}</Text>
              <Text style={[s.txt, { fontWeight: '700' }]}>{brl(sec.soma)}</Text>
            </View>
            {sec.linhas.length === 0 && <Text style={[s.sub, { marginBottom: 4 }]}>{sec.vazio}</Text>}
            {sec.linhas.map((l) => (
              <Pressable key={l.key} style={[s.card, s.linha, { padding: 12, marginBottom: 6 }]} onPress={l.onPress}>
                <View style={{ flex: 1 }}>
                  <Text style={s.txt}>{l.nome}</Text>
                  <Text style={s.sub}>
                    {isoParaBR(l.data).slice(0, 5)}
                    {l.extra ? ' · ' : ''}
                    {!!l.extra && <Text style={{ color: l.cor }}>{l.extra}</Text>}
                  </Text>
                </View>
                <Text style={s.valor}>{brl(l.valor)}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ CATEGORIAS */
export function Categorias({ dados, onSalvar, onEditar }: { dados: Dados; onSalvar: (c: Category) => void; onEditar: (c: Category) => void }) {
  return (
    <FlatList
      data={CATS}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      ListHeaderComponent={
        <Text style={[s.sub, { marginBottom: 12 }]}>
          {dados.pessoalOk
            ? 'Ligue as categorias que você quer ver ao lançar despesas, contas e compras. Toque numa categoria para renomear ou trocar ícone e cor; use o ＋ para criar uma nova.'
            : 'Para usar as categorias, crie antes as tabelas pessoais no banco (veja o README).'}
        </Text>
      }
      renderItem={({ item }) => (
        <View style={[s.card, s.linha]}>
          <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }} onPress={() => onEditar(item)}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: item.cor }} />
            <Text style={[s.txt, item.ativa === false && { opacity: 0.45 }]}>
              {item.emoji} {item.nome}
            </Text>
          </Pressable>
          <Switch value={item.ativa !== false} onValueChange={(v) => { if (dados.pessoalOk) onSalvar({ ...item, ativa: v }); }} />
        </View>
      )}
    />
  );
}

/* ------------------------------------------------------------------ CASA */
export function Casa({ rodape }: { rodape?: { titulo: string; linhas: string[]; sair?: () => void; casaId?: string; convite?: { casa: string; codigo: string; link: string } } }) {
  const [aviso, setAviso] = useState('');
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <View style={s.card}>
        <Text style={s.titulo}>{rodape?.titulo ?? 'Modo local'}</Text>
        {(rodape?.linhas ?? []).map((l) => (
          <Text key={l} style={[s.txt, { marginBottom: 6 }]} selectable>
            {l}
          </Text>
        ))}
      </View>
      {!!rodape?.convite && (
        <View style={s.card}>
          <Text style={s.titulo}>Convidar alguém para a casa</Text>
          <Text style={[s.sub, { marginBottom: 8 }]}>Envie o link: a pessoa cria a conta e já entra nesta casa, sem digitar código.</Text>
          {!!rodape.convite.link && (
            <Text style={[s.txt, { marginBottom: 8 }]} selectable>
              {rodape.convite.link}
            </Text>
          )}
          <Pressable
            style={[s.btnBloco, { backgroundColor: COR.main }]}
            onPress={async () => setAviso(await compartilharConvite(rodape.convite!.casa, rodape.convite!.codigo))}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>📲 Compartilhar convite</Text>
          </Pressable>
          {!!aviso && <Text style={[s.sub, { marginTop: 8 }]}>{aviso}</Text>}
        </View>
      )}
      {!!rodape?.casaId && <AvisosPush casaId={rodape.casaId} />}
      {rodape?.sair && (
        <Pressable style={[s.btnBloco, { backgroundColor: COR.ruim }]} onPress={rodape.sair}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Sair da conta</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
