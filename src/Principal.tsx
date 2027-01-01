import { useCallback, useEffect, useRef, useState } from 'react';
import { escolherFotoCasal } from './fotoCasal';
import { Saude } from './Saude';
import { registroLimites, Limites } from './indicadoresSaude';
import { AppState, Image, Modal, Platform, Pressable, SafeAreaView, Text, View } from 'react-native';
import { Backend } from './backend';
import { saldoDisponivel, Category, Cartao, Compra, Conta, aplicarCategorias, registroCategoria, fotoDoCasal, registroFoto, Dados, Despesa, Entrada, Meta, ehFatura, ehProjecao, dataDaFixa, fimDaFixa, fixaPulada, hojeISO, mesDe, mesLabel, mudaMes, novoId, saldoDe } from './core';
import { FormBaixa, FormCartao, FormCategoria, FormCompra, FormConta, FormDespesa, FormEntrada, FormFixa, FormMeta, FormMov, FormOrcamento, confirma } from './Forms';
import { Caixinhas, Casa, Categorias, Despesas, Saidas, Fixas, Inicio, Relatorios } from './Telas';
import { Cartoes, ContasMes, Entradas } from './TelasPessoal';
import { COR, s } from './ui';

// Logos provisórios: um é sorteado a cada vez que o app abre
const LOGOS = [
  { emoji: '🏠', cor: '#e0e7ff' },
  { emoji: '💰', cor: '#fef3c7' },
  { emoji: '🪙', cor: '#fde68a' },
  { emoji: '🏡', cor: '#d1fae5' },
  { emoji: '📊', cor: '#dbeafe' },
  { emoji: '🧾', cor: '#fce7f3' },
];

type Tela = 'inicio' | 'contas' | 'entradas' | 'cartoes' | 'despesas' | 'fixas' | 'caixinhas' | 'relatorios' | 'categorias' | 'saidas' | 'saude' | 'casa';

const MENU: { id: Tela; emoji: string; nome: string }[] = [
  { id: 'inicio', emoji: '🏠', nome: 'Início' },
  { id: 'contas', emoji: '✅', nome: 'Contas do mês' },
  { id: 'entradas', emoji: '💵', nome: 'Entradas' },
  { id: 'cartoes', emoji: '💳', nome: 'Cartões de crédito' },
  { id: 'saidas', emoji: '📋', nome: 'Despesas do mês' },
  { id: 'despesas', emoji: '🧾', nome: 'Despesas avulsas' },
  { id: 'caixinhas', emoji: '🐷', nome: 'Caixinhas' },
  { id: 'saude', emoji: '🩺', nome: 'Saúde financeira' },
  { id: 'relatorios', emoji: '📈', nome: 'Relatórios' },
  { id: 'fixas', emoji: '🔁', nome: 'Contas recorrentes' },
  { id: 'categorias', emoji: '🏷️', nome: 'Categorias' },
  { id: 'casa', emoji: '👥', nome: 'Casa e conta' },
];

type Props = {
  backend: Backend;
  rodape?: { titulo: string; linhas: string[]; sair?: () => void; casaId?: string; convite?: { casa: string; codigo: string; link: string } };
};

export default function Principal({ backend, rodape }: Props) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [tela, setTela] = useState<Tela>('inicio');
  const [menuAberto, setMenuAberto] = useState(false);
  const [mes, setMes] = useState(mesDe(hojeISO()));
  const [formDespesa, setFormDespesa] = useState(false);
  const [formFixa, setFormFixa] = useState(false);
  const [formMeta, setFormMeta] = useState(false);
  const [formOrc, setFormOrc] = useState(false);
  const [formConta, setFormConta] = useState(false);
  const [formEntrada, setFormEntrada] = useState(false);
  const [formCartao, setFormCartao] = useState(false);
  const [cartaoSel, setCartaoSel] = useState<string | null>(null);
  const [formCompra, setFormCompra] = useState<{ cartaoId?: string } | null>(null);
  const [editDespesa, setEditDespesa] = useState<Despesa | null>(null);
  const [editCompra, setEditCompra] = useState<Compra | null>(null);
  const [editEntrada, setEditEntrada] = useState<Entrada | null>(null);
  const [editConta, setEditConta] = useState<Conta | null>(null);
  const [editCartao, setEditCartao] = useState<Cartao | null>(null);
  const [formCategoria, setFormCategoria] = useState<{ cat?: Category } | null>(null);
  const [baixa, setBaixa] = useState<Conta | null>(null);
  const [mov, setMov] = useState<{ meta: Meta; tipo: 'deposito' | 'retirada' } | null>(null);
  const [logo] = useState(() => LOGOS[Math.floor(Math.random() * LOGOS.length)]);
  const geradoRef = useRef(false);

  const recarregar = useCallback(async () => {
    try {
      const d = await backend.carregar();
      aplicarCategorias(d.contas);
      setDados(d);
      setErro('');
    } catch (e: any) {
      setErro(e.message ?? 'Erro ao carregar');
    }
  }, [backend]);

  // carga inicial + atualização em tempo real (quando o outro aparelho altera algo)
  useEffect(() => {
    geradoRef.current = false;
    recarregar();
    const desassinar = backend.assinar?.(recarregar);
    // Rede de segurança: ao voltar para o app/aba, recarrega (o celular derruba a conexão em segundo plano)
    const aoVoltar = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') recarregar();
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', aoVoltar);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && recarregar());
    return () => {
      desassinar?.();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', aoVoltar);
      sub.remove();
    };
  }, [backend, recarregar]);

  // lança as contas fixas do mês atual que ainda não existem
  useEffect(() => {
    if (!dados || geradoRef.current) return;
    geradoRef.current = true;
    const atual = mesDe(hojeISO());
    const jaExiste = (f: { id: string }) =>
      dados.despesas.some((d) => d.fixaId === f.id && mesDe(d.data) === atual) || dados.contas.some((c) => c.fixaId === f.id && mesDe(c.vencimento) === atual);
    const faltam = dados.fixas.filter((f) => {
      const fim = fimDaFixa(dados, f.id);
      return !jaExiste(f) && !(fim && fim <= atual) && !fixaPulada(dados, f.id, atual);
    });
    if (!faltam.length) return;
    Promise.all(
      faltam.map((f) =>
        dados.pessoalOk
          ? backend.gerarConta(
              { id: novoId(), nome: f.descricao, previsto: f.valor, vencimento: dataDaFixa(atual, f.dia), categoria: f.categoria, debitoAuto: false, pago: false, fixaId: f.id },
              atual
            )
          : backend.gerarFixa(
              { id: novoId(), descricao: f.descricao, valor: f.valor, categoria: f.categoria, data: dataDaFixa(atual, f.dia), fixa: true, fixaId: f.id },
              atual
            )
      )
    )
      .then(recarregar)
      .catch((e) => setErro(e.message));
  }, [dados, backend, recarregar]);

  const tenta = async (fn: () => Promise<void>) => {
    try {
      await fn();
      await recarregar();
    } catch (e: any) {
      setErro(e.message ?? 'Erro');
    }
  };

  const trocarFoto = async (id = 'foto:casal') => {
    const url = await escolherFotoCasal(id === 'foto:fundo' ? 'fundo' : 'perfil');
    if (!url) return;
    tenta(async () => {
      const reg = registroFoto(url, id);
      if (dados?.contas.some((x) => x.id === reg.id)) await backend.updConta(reg);
      else await backend.addConta(reg);
    });
  };
  const removerFoto = (id = 'foto:casal') => tenta(() => backend.delConta(id));

  const salvarLimites = (l: Limites) =>
    tenta(async () => {
      const reg = registroLimites(l);
      if (dados?.contas.some((x) => x.id === reg.id)) await backend.updConta(reg);
      else await backend.addConta(reg);
    });

  const salvarCategoria = (c: Category) =>
    tenta(async () => {
      const reg = registroCategoria(c);
      if (dados?.contas.some((x) => x.id === reg.id)) await backend.updConta(reg);
      else await backend.addConta(reg);
    });

  // "despesas:2027-01" abre a lista já naquele mês
  const ir = (destino: string) => {
    const [t, m] = destino.split(':');
    if (m) setMes(m);
    setTela(t as Tela);
    setMenuAberto(false);
  };

  if (!dados)
    return (
      <SafeAreaView style={s.tela}>
        <Text style={[s.sub, { margin: 40, textAlign: 'center' }]}>{erro || 'Carregando…'}</Text>
      </SafeAreaView>
    );

  const atual = MENU.find((m) => m.id === tela)!;
  // botão ＋ de cada tela
  const acaoFab =
    tela === 'despesas' ? () => setFormDespesa(true) : tela === 'contas' && dados.pessoalOk ? () => setFormConta(true) : tela === 'entradas' && dados.pessoalOk ? () => setFormEntrada(true) : tela === 'cartoes' && dados.pessoalOk ? () => (dados.cartoes.length ? setFormCompra({ cartaoId: cartaoSel ?? undefined }) : setFormCartao(true)) : tela === 'fixas' ? () => setFormFixa(true) : tela === 'categorias' && dados.pessoalOk ? () => setFormCategoria({}) : tela === 'caixinhas' && dados.metasOk ? () => setFormMeta(true) : null;

  return (
    <SafeAreaView style={s.tela}>
      <View style={s.centro}>
        <View style={[s.linha, { paddingHorizontal: 12, paddingTop: Platform.OS === 'android' ? 40 : 12, paddingBottom: 6, justifyContent: 'flex-start' }]}>
          <Pressable onPress={() => setMenuAberto(true)} style={s.seta} accessibilityLabel="Abrir menu">
            <Text style={{ fontSize: 26, color: COR.main }}>☰</Text>
          </Pressable>
          <Text style={[s.mes, { flex: 1 }]}>
            {atual.emoji} {atual.nome}
          </Text>
        </View>

        {!!erro && <Text style={{ color: COR.ruim, marginHorizontal: 16 }}>{erro}</Text>}

        <View style={{ flex: 1 }}>
          {tela === 'inicio' && <Inicio dados={dados} logo={logo} foto={fotoDoCasal(dados.contas)} fundo={fotoDoCasal(dados.contas, 'foto:fundo')} onFoto={trocarFoto} onRemoverFoto={removerFoto} nomeCasa={rodape?.titulo} ir={ir} onNovaDespesa={() => setFormDespesa(true)} mes={mes} setMes={setMes} />}
          {tela === 'contas' && <ContasMes dados={dados} mes={mes} setMes={setMes} onBaixa={setBaixa} ir={ir} />}
          {tela === 'entradas' && <Entradas dados={dados} backend={backend} tenta={tenta} mes={mes} setMes={setMes} onEditar={setEditEntrada} />}
          {tela === 'cartoes' && <Cartoes dados={dados} backend={backend} tenta={tenta} mes={mes} setMes={setMes} sel={cartaoSel} setSel={setCartaoSel} onCompra={(id) => setFormCompra({ cartaoId: id })} onEditarCompra={setEditCompra} onEditarCartao={setEditCartao} onNovoCartao={() => setFormCartao(true)} />}
          {tela === 'saidas' && <Saidas dados={dados} mes={mes} setMes={setMes} onEditarDespesa={setEditDespesa} onBaixa={setBaixa} ir={ir} />}
          {tela === 'despesas' && <Despesas dados={dados} backend={backend} tenta={tenta} mes={mes} setMes={setMes} onEditar={setEditDespesa} />}
          {tela === 'fixas' && <Fixas dados={dados} backend={backend} tenta={tenta} />}
          {tela === 'caixinhas' && <Caixinhas dados={dados} backend={backend} tenta={tenta} onMov={(meta, tipo) => setMov({ meta, tipo })} />}
          {tela === 'relatorios' && <Relatorios dados={dados} mes={mes} setMes={setMes} onOrcamento={() => setFormOrc(true)} />}
          {tela === 'categorias' && <Categorias dados={dados} onSalvar={salvarCategoria} onEditar={(cat) => setFormCategoria({ cat })} />}
          {tela === 'saude' && <Saude dados={dados} mes={mes} setMes={setMes} onSalvarLimites={salvarLimites} />}
          {tela === 'casa' && <Casa rodape={rodape} />}
        </View>

        {acaoFab && (
          <Pressable style={s.fab} onPress={acaoFab} accessibilityLabel="Adicionar">
            <Text style={s.fabTxt}>＋</Text>
          </Pressable>
        )}
      </View>

      {/* Menu lateral */}
      <Modal visible={menuAberto} animationType="fade" transparent onRequestClose={() => setMenuAberto(false)}>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ width: 280, maxWidth: '80%', backgroundColor: '#fff', paddingTop: Platform.OS === 'android' ? 48 : 24, paddingHorizontal: 12 }}>
            <View style={{ alignItems: 'center', paddingVertical: 16 }}>
              {fotoDoCasal(dados.contas) ? (
                <Image source={{ uri: fotoDoCasal(dados.contas) }} style={{ width: 72, height: 72, borderRadius: 36 }} />
              ) : (
                <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: logo.cor, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 34 }}>{logo.emoji}</Text>
                </View>
              )}
              <Text style={{ fontSize: 20, fontWeight: '800', color: COR.txt, marginTop: 8 }}>CustoCasa</Text>
              {!!rodape?.titulo && <Text style={s.sub}>{rodape.titulo}</Text>}
            </View>
            {MENU.map((m) => (
              <Pressable
                key={m.id}
                onPress={() => ir(m.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 12, backgroundColor: tela === m.id ? '#e0e7ff' : 'transparent' }}
              >
                <Text style={{ fontSize: 22 }}>{m.emoji}</Text>
                <Text style={{ fontSize: 16, fontWeight: tela === m.id ? '700' : '500', color: tela === m.id ? COR.main : COR.txt }}>{m.nome}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.5)' }} onPress={() => setMenuAberto(false)} accessibilityLabel="Fechar menu" />
        </View>
      </Modal>

      <FormDespesa
        visivel={formDespesa}
        onFechar={() => setFormDespesa(false)}
        onSalvar={(d) => {
          setFormDespesa(false);
          setMes(mesDe(d.data));
          tenta(() => backend.addDespesa(d));
          if (tela === 'inicio') setTela('despesas');
        }}
      />
      <FormDespesa
        visivel={!!editDespesa}
        inicial={editDespesa}
        onFechar={() => setEditDespesa(null)}
        onSalvar={(d) => {
          setEditDespesa(null);
          setMes(mesDe(d.data));
          tenta(() => backend.updDespesa(d));
        }}
        onExcluir={() => {
          const d = editDespesa!;
          setEditDespesa(null);
          confirma(`Excluir a despesa "${d.descricao}"?`, () => tenta(() => backend.delDespesa(d.id)));
        }}
      />
      <FormFixa
        visivel={formFixa}
        onFechar={() => setFormFixa(false)}
        onSalvar={(f) => {
          setFormFixa(false);
          geradoRef.current = false; // permite lançar já neste mês
          tenta(() => backend.addFixa(f));
        }}
      />
      <FormMeta
        visivel={formMeta}
        onFechar={() => setFormMeta(false)}
        onSalvar={(m) => {
          setFormMeta(false);
          tenta(() => backend.addMeta(m));
        }}
      />
      <FormMov
        meta={mov?.meta ?? null}
        tipo={mov?.tipo ?? 'deposito'}
        saldo={mov ? saldoDe(dados.movs, mov.meta.id) : 0}
        disponivel={dados.pessoalOk ? saldoDisponivel(dados, mesDe(hojeISO())) : undefined}
        mesRotulo={mesLabel(mesDe(hojeISO()))}
        onFechar={() => setMov(null)}
        onSalvar={(valor) => {
          const m = mov!;
          setMov(null);
          tenta(() => backend.addMov({ id: novoId(), metaId: m.meta.id, valor, data: hojeISO() }));
        }}
      />
      <FormConta
        visivel={formConta}
        mes={mes}
        onFechar={() => setFormConta(false)}
        onSalvar={(c) => {
          setFormConta(false);
          setMes(mesDe(c.vencimento));
          tenta(() => backend.addConta(c));
        }}
      />
      <FormBaixa
        conta={baixa}
        onFechar={() => setBaixa(null)}
        onBaixa={(valorPago, pagoEm) => {
          const c = baixa!;
          setBaixa(null);
          const nova = { ...c, pago: true, valorPago, pagoEm };
          // a fatura ainda não tem registro até a primeira baixa
          tenta(() => {
            if (ehProjecao(c)) return backend.gerarConta({ ...nova, id: novoId() }, mesDe(c.vencimento)); // recorrente de mês futuro: vira conta real
            return ehFatura(c) && !dados.contas.some((x) => x.id === c.id) ? backend.addConta(nova) : backend.updConta(nova);
          });
        }}
        onDesfazer={() => {
          const c = baixa!;
          setBaixa(null);
          tenta(() => (ehFatura(c) ? backend.delConta(c.id) : backend.updConta({ ...c, pago: false, valorPago: undefined, pagoEm: undefined })));
        }}
        onExcluir={(modo) => {
          const c = baixa!;
          setBaixa(null);
          if (!c.fixaId || !modo) return confirma(`Excluir a conta "${c.nome}"?`, () => tenta(() => backend.delConta(c.id)));
          const fid = c.fixaId;
          const m = mesDe(c.vencimento);
          const real = dados.contas.some((x) => x.id === c.id);
          const marca = async (prefixo: 'pula' | 'fim', mm: string) => {
            const id = `${prefixo}:${fid}:${mm}`;
            if (dados.contas.some((x) => x.id === id)) return;
            await backend.addConta({ id, nome: 'marcador', previsto: 0, vencimento: `${mm}-01`, categoria: 'outros', debitoAuto: false, pago: true });
          };
          if (modo === 'este') {
            confirma(`Excluir "${c.nome}" só de ${mesLabel(m)}? Os outros meses continuam.`, () =>
              tenta(async () => {
                if (real) await backend.delConta(c.id);
                await marca('pula', m);
              })
            );
          } else {
            // conta já paga neste mês fica; a série termina a partir do mês seguinte
            const fim = c.pago ? mudaMes(m, 1) : m;
            confirma(`Encerrar "${c.nome}" a partir de ${mesLabel(fim)}? Ela some desse mês em diante.`, () =>
              tenta(async () => {
                if (real && !c.pago) await backend.delConta(c.id);
                await marca('fim', fim);
              })
            );
          }
        }}
        onEditar={() => {
          const c = baixa!;
          setBaixa(null);
          setEditConta(c);
        }}
      />
      <FormConta
        visivel={!!editConta}
        mes={mes}
        inicial={editConta}
        onFechar={() => setEditConta(null)}
        onSalvar={(c) => {
          setEditConta(null);
          setMes(mesDe(c.vencimento));
          tenta(() => (ehProjecao(c) ? backend.gerarConta({ ...c, id: novoId() }, mesDe(c.vencimento)) : backend.updConta(c)));
        }}
        onExcluir={() => {
          const c = editConta!;
          setEditConta(null);
          confirma(`Excluir a conta "${c.nome}"?`, () => tenta(() => backend.delConta(c.id)));
        }}
      />
      <FormEntrada
        visivel={!!editEntrada}
        inicial={editEntrada}
        onFechar={() => setEditEntrada(null)}
        onSalvar={(e) => {
          setEditEntrada(null);
          setMes(mesDe(e.data));
          tenta(() => backend.updEntrada(e));
        }}
        onExcluir={() => {
          const e = editEntrada!;
          setEditEntrada(null);
          confirma(`Excluir a entrada "${e.descricao}"?`, () => tenta(() => backend.delEntrada(e.id)));
        }}
      />
      <FormEntrada
        visivel={formEntrada}
        onFechar={() => setFormEntrada(false)}
        onSalvar={(e) => {
          setFormEntrada(false);
          setMes(mesDe(e.data));
          tenta(() => backend.addEntrada(e));
        }}
      />
      <FormCategoria
        visivel={!!formCategoria}
        inicial={formCategoria?.cat}
        base={!!formCategoria?.cat && !formCategoria.cat.id.startsWith('c_')}
        onFechar={() => setFormCategoria(null)}
        onSalvar={(c) => {
          setFormCategoria(null);
          salvarCategoria(c);
        }}
        onExcluir={() => {
          const c = formCategoria?.cat;
          if (!c) return;
          confirma('Excluir esta categoria? Os lançamentos que a usam passam a aparecer como "Outros".', () => {
            setFormCategoria(null);
            tenta(() => backend.delConta('cat:' + c.id));
          });
        }}
      />
      <FormCartao
        visivel={formCartao}
        onFechar={() => setFormCartao(false)}
        onSalvar={(c) => {
          setFormCartao(false);
          tenta(() => backend.addCartao(c));
        }}
      />
      <FormCartao
        visivel={!!editCartao}
        inicial={editCartao}
        onFechar={() => setEditCartao(null)}
        onSalvar={(c) => {
          setEditCartao(null);
          tenta(() => backend.updCartao(c));
        }}
      />
      <FormCompra
        visivel={!!formCompra}
        cartoes={dados.cartoes}
        cartaoPadrao={formCompra?.cartaoId}
        onFechar={() => setFormCompra(null)}
        onSalvar={(c) => {
          setFormCompra(null);
          tenta(() => backend.addCompra(c));
        }}
      />
      <FormCompra
        visivel={!!editCompra}
        cartoes={dados.cartoes}
        inicial={editCompra}
        onFechar={() => setEditCompra(null)}
        onSalvar={(c) => {
          setEditCompra(null);
          tenta(() => backend.updCompra(c));
        }}
        onExcluir={() => {
          const c = editCompra!;
          setEditCompra(null);
          confirma(`Excluir a compra "${c.descricao}"?`, () => tenta(() => backend.delCompra(c.id)));
        }}
      />
      <FormOrcamento
        visivel={formOrc}
        atual={dados.orcamento}
        onFechar={() => setFormOrc(false)}
        onSalvar={(v) => {
          setFormOrc(false);
          tenta(() => backend.setOrcamento(v));
        }}
      />
    </SafeAreaView>
  );
}
