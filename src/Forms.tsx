import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import {
  CATEGORIAS,
  categoriaPadrao,
  CORES_CATEGORIA,
  EMOJIS_CATEGORIA,
  Category,
  CORES_CARTAO,
  Cartao,
  Compra,
  Conta,
  Entrada,
  dataDaFixa,
  faturaInicial,
  mesLabel,
  valorParcela,
  Despesa,
  EMOJIS_META,
  Fixa,
  Meta,
  brl,
  dataBRparaISO,
  hojeISO,
  isoParaBR,
  novoId,
  parseValor,
  ehFatura,
} from './core';
import { CampoData } from './CampoData';
import { Limites } from './indicadoresSaude';
import { escanearNota, ocrDisponivel } from './ocrNota';
import { COR, s } from './ui';

export function confirma(msg: string, fazer: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(msg)) fazer();
  } else {
    Alert.alert(msg, undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: fazer },
    ]);
  }
}

function Chips({ valor, onChange }: { valor: string; onChange: (id: string) => void }) {
  return (
    <View style={s.chips}>
      {CATEGORIAS.filter((c) => c.ativa !== false || c.id === valor).map((c) => (
        <Pressable key={c.id} onPress={() => onChange(c.id)} style={[s.chip, valor === c.id && { backgroundColor: c.cor, borderColor: c.cor }]}>
          <Text style={{ color: valor === c.id ? '#fff' : COR.txt }}>
            {c.emoji} {c.nome}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Botoes({ onFechar, onOk, ok = 'Salvar', corOk = COR.main }: { onFechar: () => void; onOk: () => void; ok?: string; corOk?: string }) {
  return (
    <View style={[s.linha, { marginTop: 12 }]}>
      <Pressable style={[s.btn, { backgroundColor: '#e2e8f0' }]} onPress={onFechar}>
        <Text style={{ color: COR.txt, fontWeight: '600' }}>Cancelar</Text>
      </Pressable>
      <Pressable style={[s.btn, { backgroundColor: corOk }]} onPress={onOk}>
        <Text style={{ color: '#fff', fontWeight: '600' }}>{ok}</Text>
      </Pressable>
    </View>
  );
}

// Lembra se o painel está em modo edição mesmo enquanto ele fecha (o pai já zerou o item), para o título não piscar.
function useEditando(visivel: boolean, inicial: unknown) {
  const r = useRef(false);
  if (visivel) r.current = !!inicial;
  return r.current;
}

function BotaoExcluir({ onPress, texto }: { onPress: () => void; texto: string }) {
  return (
    <Pressable style={{ marginTop: 14 }} onPress={onPress}>
      <Text style={{ color: COR.ruim, textAlign: 'center', fontWeight: '600' }}>{texto}</Text>
    </Pressable>
  );
}

function Folha({ visivel, onFechar, children }: { visivel: boolean; onFechar: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visivel} animationType="slide" transparent onRequestClose={onFechar}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fundoModal}>
        <View style={s.modal}>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function FormDespesa({
  visivel,
  inicial,
  onFechar,
  onSalvar,
  onExcluir,
}: {
  visivel: boolean;
  inicial?: Despesa | null;
  onFechar: () => void;
  onSalvar: (d: Despesa) => void;
  onExcluir?: () => void;
}) {
  const editando = useEditando(visivel, inicial);
  const [descricao, setDescricao] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [categoria, setCategoria] = useState(categoriaPadrao());
  const [data, setData] = useState(isoParaBR(hojeISO()));
  const [fixa, setFixa] = useState(false);
  const [erro, setErro] = useState('');
  const [lendo, setLendo] = useState<number | null>(null);
  const [aviso, setAviso] = useState('');

  const escanear = async () => {
    setErro('');
    setAviso('');
    setLendo(0);
    try {
      const r = await escanearNota((p) => setLendo(p));
      if (!r) return;
      if (r.valor) setValorTxt(r.valor.toFixed(2).replace('.', ','));
      if (r.dataISO) setData(isoParaBR(r.dataISO));
      if (r.descricao) setDescricao(r.descricao);
      if (r.categoria) setCategoria(r.categoria);
      const achou = [r.valor && 'valor', r.dataISO && 'data', r.descricao && 'local'].filter(Boolean);
      setAviso(
        achou.length
          ? `${r.fonte === 'ia' ? '✨ Lido por IA' : 'Leitura simples'}: ${achou.join(', ')}. Confira os campos antes de salvar.`
          : 'Não consegui ler esta nota. Tente de novo com mais luz, a nota esticada e de cima, ou digite à mão.',
      );
    } catch {
      setErro('Não consegui ler a foto agora. Verifique a internet ou digite à mão.');
    } finally {
      setLendo(null);
    }
  };

  useEffect(() => {
    if (visivel) {
      setLendo(null);
      setAviso('');
      setDescricao(inicial?.descricao ?? '');
      setValorTxt(inicial ? inicial.valor.toFixed(2).replace('.', ',') : '');
      setCategoria(inicial?.categoria ?? categoriaPadrao());
      setData(isoParaBR(inicial?.data ?? hojeISO()));
      setFixa(inicial?.fixa ?? false);
      setErro('');
    }
  }, [visivel, inicial?.id]);

  const enviar = () => {
    const valor = parseValor(valorTxt);
    if (!descricao.trim()) return setErro('Informe uma descrição.');
    if (!(valor > 0)) return setErro('Informe um valor válido.');
    const iso = dataBRparaISO(data);
    if (!iso) return setErro('Data inválida. Use o formato DD/MM/AAAA, por exemplo 25/01/2026.');
    onSalvar({ ...inicial, id: inicial?.id ?? novoId(), descricao: descricao.trim(), valor, categoria, data: iso, fixa });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>{editando ? 'Editar despesa' : 'Nova despesa'}</Text>
      {ocrDisponivel && !editando && (
        <Pressable
          onPress={lendo === null ? escanear : undefined}
          style={[s.chip, { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 12, marginBottom: 10, borderColor: COR.main }]}
        >
          <Text style={{ color: COR.main, fontWeight: '700' }}>{lendo === null ? '📷 Escanear nota fiscal' : `Lendo a nota… ${Math.round(lendo * 100)}%`}</Text>
        </Pressable>
      )}
      {!!aviso && <Text style={[s.sub, { marginBottom: 8 }]}>{aviso}</Text>}
      <TextInput style={s.input} placeholder="Descrição (ex.: Mercado)" value={descricao} onChangeText={setDescricao} />
      <TextInput style={s.input} placeholder="Valor (ex.: 150,90)" keyboardType="decimal-pad" value={valorTxt} onChangeText={setValorTxt} />
      <CampoData rotulo="Data" value={data} onChange={setData} />
      <Chips valor={categoria} onChange={setCategoria} />
      <View style={[s.linha, { marginVertical: 12 }]}>
        <Text style={s.txt}>Marcar como conta fixa</Text>
        <Switch value={fixa} onValueChange={setFixa} />
      </View>
      {!!erro && <Text style={{ color: COR.ruim }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
      {editando && onExcluir && <BotaoExcluir onPress={onExcluir} texto="Excluir esta despesa" />}
    </Folha>
  );
}

export function FormCategoria({
  visivel,
  inicial,
  base,
  onFechar,
  onSalvar,
  onExcluir,
}: {
  visivel: boolean;
  inicial?: Category | null;
  base?: boolean; // categoria padrão: só pode renomear/ocultar, não excluir
  onFechar: () => void;
  onSalvar: (c: Category) => void;
  onExcluir?: () => void;
}) {
  const editando = useEditando(visivel, inicial);
  const [nome, setNome] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS_CATEGORIA[0]);
  const [cor, setCor] = useState(CORES_CATEGORIA[0]);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (visivel) {
      setNome(inicial?.nome ?? '');
      setEmoji(inicial?.emoji ?? EMOJIS_CATEGORIA[0]);
      setCor(inicial?.cor ?? CORES_CATEGORIA[0]);
      setErro('');
    }
  }, [visivel, inicial?.id]);

  const enviar = () => {
    if (!nome.trim()) return setErro('Informe o nome da categoria.');
    if (nome.includes('|')) return setErro('O nome não pode ter o caractere |.');
    onSalvar({ id: inicial?.id ?? 'c_' + novoId(), nome: nome.trim(), emoji, cor, ativa: inicial?.ativa ?? true });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>{editando ? 'Editar categoria' : 'Nova categoria'}</Text>
      <TextInput style={s.input} placeholder="Nome (ex.: Pet, Academia)" value={nome} onChangeText={setNome} />
      <Text style={[s.sub, { marginBottom: 6 }]}>Ícone</Text>
      <View style={s.chips}>
        {EMOJIS_CATEGORIA.map((e) => (
          <Pressable key={e} onPress={() => setEmoji(e)} style={[s.chip, emoji === e && { borderColor: COR.main, backgroundColor: '#e0e7ff' }]}>
            <Text style={{ fontSize: 18 }}>{e}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[s.sub, { marginVertical: 6 }]}>Cor</Text>
      <View style={s.chips}>
        {CORES_CATEGORIA.map((c) => (
          <Pressable key={c} onPress={() => setCor(c)} style={[s.chip, { backgroundColor: c, borderColor: cor === c ? COR.txt : c, borderWidth: cor === c ? 3 : 1, width: 40, height: 40 }]} />
        ))}
      </View>
      {!!erro && <Text style={{ color: COR.ruim, marginTop: 8 }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
      {editando && !base && onExcluir && <BotaoExcluir onPress={onExcluir} texto="Excluir esta categoria" />}
    </Folha>
  );
}

export function FormFixa({ visivel, onFechar, onSalvar }: { visivel: boolean; onFechar: () => void; onSalvar: (f: Fixa) => void }) {
  const [descricao, setDescricao] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [diaTxt, setDiaTxt] = useState('');
  const [categoria, setCategoria] = useState(categoriaPadrao());
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (visivel) {
      setDescricao('');
      setValorTxt('');
      setDiaTxt('');
      setCategoria(categoriaPadrao());
      setErro('');
    }
  }, [visivel]);

  const enviar = () => {
    const valor = parseValor(valorTxt);
    const dia = parseInt(diaTxt, 10);
    if (!descricao.trim()) return setErro('Informe uma descrição.');
    if (!(valor > 0)) return setErro('Informe um valor válido.');
    if (!(dia >= 1 && dia <= 31)) return setErro('Dia de vencimento deve ser de 1 a 31.');
    onSalvar({ id: novoId(), descricao: descricao.trim(), valor, categoria, dia });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>Nova conta fixa</Text>
      <TextInput style={s.input} placeholder="Descrição (ex.: Aluguel)" value={descricao} onChangeText={setDescricao} />
      <TextInput style={s.input} placeholder="Valor mensal (ex.: 1500,00)" keyboardType="decimal-pad" value={valorTxt} onChangeText={setValorTxt} />
      <TextInput style={s.input} placeholder="Dia do vencimento (1 a 31)" keyboardType="number-pad" value={diaTxt} onChangeText={setDiaTxt} />
      <Chips valor={categoria} onChange={setCategoria} />
      {!!erro && <Text style={{ color: COR.ruim, marginTop: 8 }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
    </Folha>
  );
}

export function FormOrcamento({ visivel, atual, onFechar, onSalvar }: { visivel: boolean; atual: number; onFechar: () => void; onSalvar: (v: number) => void }) {
  const [txt, setTxt] = useState('');
  useEffect(() => {
    if (visivel) setTxt(atual ? String(atual).replace('.', ',') : '');
  }, [visivel, atual]);
  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>Orçamento mensal</Text>
      <TextInput style={s.input} placeholder="Ex.: 4500,00" keyboardType="decimal-pad" value={txt} onChangeText={setTxt} />
      <Botoes
        onFechar={onFechar}
        onOk={() => {
          const v = txt.trim() === '' ? 0 : parseValor(txt);
          if (v >= 0) onSalvar(v);
        }}
      />
    </Folha>
  );
}

export function FormMeta({ visivel, onFechar, onSalvar }: { visivel: boolean; onFechar: () => void; onSalvar: (m: Meta) => void }) {
  const [nome, setNome] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS_META[0]);
  const [alvoTxt, setAlvoTxt] = useState('');
  const [prazo, setPrazo] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (visivel) {
      setNome('');
      setEmoji(EMOJIS_META[0]);
      setAlvoTxt('');
      setPrazo('');
      setErro('');
    }
  }, [visivel]);

  const enviar = () => {
    const alvo = parseValor(alvoTxt);
    if (!nome.trim()) return setErro('Dê um nome para a caixinha (ex.: Viagem).');
    if (!(alvo > 0)) return setErro('Informe o valor que você quer juntar.');
    let iso: string | undefined;
    if (prazo.trim()) {
      const p = dataBRparaISO(prazo);
      if (!p) return setErro('Prazo inválido. Use DD/MM/AAAA ou deixe em branco.');
      if (p <= hojeISO()) return setErro('O prazo precisa ser uma data futura.');
      iso = p;
    }
    onSalvar({ id: novoId(), nome: nome.trim(), emoji, alvo, prazo: iso });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>Nova caixinha</Text>
      <TextInput style={s.input} placeholder="Nome (ex.: Viagem de férias)" value={nome} onChangeText={setNome} />
      <TextInput style={s.input} placeholder="Quanto quer juntar? (ex.: 5000,00)" keyboardType="decimal-pad" value={alvoTxt} onChangeText={setAlvoTxt} />
      <CampoData rotulo="Prazo (opcional)" value={prazo} onChange={setPrazo} />
      <View style={s.chips}>
        {EMOJIS_META.map((e) => (
          <Pressable key={e} onPress={() => setEmoji(e)} style={[s.chip, emoji === e && { backgroundColor: '#e0e7ff', borderColor: COR.main }]}>
            <Text style={{ fontSize: 20 }}>{e}</Text>
          </Pressable>
        ))}
      </View>
      {!!erro && <Text style={{ color: COR.ruim, marginTop: 8 }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
    </Folha>
  );
}

export function FormMov({
  meta,
  saldo,
  disponivel,
  mesRotulo,
  tipo,
  onFechar,
  onSalvar,
}: {
  meta: Meta | null;
  saldo: number;
  disponivel?: number; // saldo livre do mês (entradas − saídas − caixinhas); undefined = sem controle de entradas
  mesRotulo?: string;
  tipo: 'deposito' | 'retirada';
  onFechar: () => void;
  onSalvar: (valor: number) => void;
}) {
  const [txt, setTxt] = useState('');
  const [erro, setErro] = useState('');
  useEffect(() => {
    setTxt('');
    setErro('');
  }, [meta?.id, tipo]);

  const dep = tipo === 'deposito';
  const vPrev = parseValor(txt) > 0 ? parseValor(txt) : 0;
  const enviar = () => {
    const v = parseValor(txt);
    if (!(v > 0)) return setErro('Informe um valor válido.');
    if (!dep && v > saldo + 0.001) return setErro(`Você só tem ${brl(saldo)} guardados nesta caixinha.`);
    if (dep && disponivel !== undefined && v > disponivel + 0.001) return setErro(`Você só tem ${brl(Math.max(disponivel, 0))} de saldo disponível em ${mesRotulo ?? 'este mês'}.`);
    onSalvar(dep ? v : -v);
  };

  return (
    <Folha visivel={!!meta} onFechar={onFechar}>
      <Text style={s.titulo}>
        {dep ? 'Guardar em' : 'Retirar de'} {meta?.emoji} {meta?.nome}
      </Text>
      {disponivel !== undefined && (
        <Text style={[s.sub, { marginBottom: 4 }]}>
          Saldo disponível em {mesRotulo ?? 'este mês'}: <Text style={{ fontWeight: '700', color: disponivel >= 0 ? COR.bom : COR.ruim }}>{brl(disponivel)}</Text>
        </Text>
      )}
      <Text style={[s.sub, { marginBottom: 8 }]}>
        Guardado nesta caixinha: <Text style={{ fontWeight: '700' }}>{brl(saldo)}</Text>
      </Text>
      <TextInput style={s.input} placeholder="Valor (ex.: 200,00)" keyboardType="decimal-pad" value={txt} onChangeText={setTxt} autoFocus />
      {vPrev > 0 && (
        <Text style={[s.sub, { marginBottom: 8 }]}>
          Depois: caixinha {brl(saldo + (dep ? vPrev : -vPrev))}
          {disponivel !== undefined ? ` · saldo disponível ${brl(disponivel + (dep ? -vPrev : vPrev))}` : ''}
        </Text>
      )}
      {!!erro && <Text style={{ color: COR.ruim }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} ok={dep ? 'Guardar' : 'Retirar'} corOk={dep ? COR.bom : COR.ruim} />
    </Folha>
  );
}

/* ===================================================== Pessoal: contas, entradas, cartões */

export function FormConta({
  visivel,
  mes,
  inicial,
  onFechar,
  onSalvar,
  onExcluir,
}: {
  visivel: boolean;
  mes: string;
  inicial?: Conta | null;
  onFechar: () => void;
  onSalvar: (c: Conta) => void;
  onExcluir?: () => void;
}) {
  const editando = useEditando(visivel, inicial);
  const [nome, setNome] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [venc, setVenc] = useState('');
  const [categoria, setCategoria] = useState(categoriaPadrao());
  const [debito, setDebito] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (visivel) {
      setNome(inicial?.nome ?? '');
      setValorTxt(inicial ? inicial.previsto.toFixed(2).replace('.', ',') : '');
      setVenc(isoParaBR(inicial?.vencimento ?? dataDaFixa(mes, 10)));
      setCategoria(inicial?.categoria ?? categoriaPadrao());
      setDebito(inicial?.debitoAuto ?? false);
      setErro('');
    }
  }, [visivel, mes, inicial?.id]);

  const enviar = () => {
    const previsto = parseValor(valorTxt);
    if (!nome.trim()) return setErro('Informe o nome da conta.');
    if (!(previsto >= 0)) return setErro('Informe o valor previsto.');
    const iso = dataBRparaISO(venc);
    if (!iso) return setErro('Vencimento inválido. Use DD/MM/AAAA.');
    onSalvar({ pago: false, ...inicial, id: inicial?.id ?? novoId(), nome: nome.trim(), previsto, vencimento: iso, categoria, debitoAuto: debito });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>{editando ? 'Editar conta' : 'Nova conta do mês'}</Text>
      <TextInput style={s.input} placeholder="Nome (ex.: Energia elétrica, Aluguel)" value={nome} onChangeText={setNome} />
      <TextInput style={s.input} placeholder="Valor previsto (ex.: 150,90)" keyboardType="decimal-pad" value={valorTxt} onChangeText={setValorTxt} />
      <CampoData rotulo="Vencimento" value={venc} onChange={setVenc} />
      <Chips valor={categoria} onChange={setCategoria} />
      <View style={[s.linha, { marginVertical: 12 }]}>
        <Text style={s.txt}>Débito automático agendado</Text>
        <Switch value={debito} onValueChange={setDebito} />
      </View>
      {!!erro && <Text style={{ color: COR.ruim }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
      {editando && onExcluir && <BotaoExcluir onPress={onExcluir} texto="Excluir esta conta" />}
    </Folha>
  );
}

export function FormBaixa({
  conta,
  onFechar,
  onBaixa,
  onDesfazer,
  onExcluir,
  onEditar,
}: {
  conta: Conta | null;
  onFechar: () => void;
  onBaixa: (valorPago: number, pagoEm: string) => void;
  onDesfazer: () => void;
  onExcluir: (modo?: 'este' | 'proximos') => void;
  onEditar: () => void;
}) {
  const fatura = !!conta && ehFatura(conta);
  const recorrente = !!conta?.fixaId;
  const [opcoes, setOpcoes] = useState(false);
  const [valorTxt, setValorTxt] = useState('');
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (conta) {
      const v = conta.pago ? conta.valorPago ?? conta.previsto : conta.previsto;
      setValorTxt(String(v).replace('.', ','));
      setData(isoParaBR(conta.pagoEm ?? hojeISO()));
      setErro('');
      setOpcoes(false);
    }
  }, [conta?.id, conta?.pago]);

  const enviar = () => {
    const v = parseValor(valorTxt);
    if (!(v >= 0)) return setErro('Informe o valor pago.');
    const iso = dataBRparaISO(data);
    if (!iso) return setErro('Data inválida. Use DD/MM/AAAA.');
    onBaixa(v, iso);
  };

  return (
    <Folha visivel={!!conta} onFechar={onFechar}>
      <Text style={s.titulo}>{conta?.pago ? 'Editar pagamento' : fatura ? 'Pagar fatura' : 'Dar baixa'}</Text>
      <Text style={[s.sub, { marginBottom: 8 }]}>
        {conta?.nome} · previsto {conta ? brl(conta.previsto) : ''}
      </Text>
      <TextInput style={s.input} placeholder="Valor pago" keyboardType="decimal-pad" value={valorTxt} onChangeText={setValorTxt} />
      <CampoData rotulo="Data do pagamento" value={data} onChange={setData} />
      {!!erro && <Text style={{ color: COR.ruim }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} ok="Confirmar pagamento" corOk={COR.bom} />
      {conta?.pago && (
        <Pressable style={{ marginTop: 14 }} onPress={onDesfazer}>
          <Text style={{ color: COR.main, textAlign: 'center' }}>Desfazer baixa (voltar para em aberto)</Text>
        </Pressable>
      )}
      {fatura ? (
        <Text style={[s.sub, { marginTop: 12, fontSize: 12, textAlign: 'center' }]}>O valor previsto da fatura é a soma das compras do cartão neste mês.</Text>
      ) : (
        <>
          <Pressable style={{ marginTop: 14 }} onPress={onEditar}>
            <Text style={{ color: COR.main, textAlign: 'center', fontWeight: '600' }}>Editar nome, valor previsto ou vencimento</Text>
          </Pressable>
          {recorrente && opcoes ? (
            <View style={{ marginTop: 14, gap: 8 }}>
              <Text style={[s.sub, { textAlign: 'center' }]}>Esta conta é recorrente. Excluir:</Text>
              <Pressable style={[s.btn, { backgroundColor: '#fee2e2', paddingVertical: 10 }]} onPress={() => onExcluir('este')}>
                <Text style={{ color: COR.ruim, fontWeight: '700' }}>Só deste mês</Text>
              </Pressable>
              <Pressable style={[s.btn, { backgroundColor: '#fee2e2', paddingVertical: 10 }]} onPress={() => onExcluir('proximos')}>
                <Text style={{ color: COR.ruim, fontWeight: '700' }}>Deste mês e dos próximos (encerrar)</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={{ marginTop: 14 }} onPress={() => (recorrente ? setOpcoes(true) : onExcluir())}>
              <Text style={{ color: COR.ruim, textAlign: 'center' }}>Excluir esta conta</Text>
            </Pressable>
          )}
        </>
      )}
    </Folha>
  );
}

export function FormEntrada({
  visivel,
  inicial,
  onFechar,
  onSalvar,
  onExcluir,
}: {
  visivel: boolean;
  inicial?: Entrada | null;
  onFechar: () => void;
  onSalvar: (e: Entrada) => void;
  onExcluir?: () => void;
}) {
  const editando = useEditando(visivel, inicial);
  const [descricao, setDescricao] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (visivel) {
      setDescricao(inicial?.descricao ?? '');
      setValorTxt(inicial ? inicial.valor.toFixed(2).replace('.', ',') : '');
      setData(isoParaBR(inicial?.data ?? hojeISO()));
      setErro('');
    }
  }, [visivel, inicial?.id]);

  const enviar = () => {
    const valor = parseValor(valorTxt);
    if (!descricao.trim()) return setErro('Informe a descrição (ex.: Salário).');
    if (!(valor > 0)) return setErro('Informe um valor válido.');
    const iso = dataBRparaISO(data);
    if (!iso) return setErro('Data inválida. Use DD/MM/AAAA.');
    onSalvar({ id: inicial?.id ?? novoId(), descricao: descricao.trim(), valor, data: iso });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>{editando ? 'Editar entrada' : 'Nova entrada'}</Text>
      <TextInput style={s.input} placeholder="Descrição (ex.: Salário, Renda extra)" value={descricao} onChangeText={setDescricao} />
      <TextInput style={s.input} placeholder="Valor (ex.: 3500,00)" keyboardType="decimal-pad" value={valorTxt} onChangeText={setValorTxt} />
      <CampoData rotulo="Data" value={data} onChange={setData} />
      {!!erro && <Text style={{ color: COR.ruim }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
      {editando && onExcluir && <BotaoExcluir onPress={onExcluir} texto="Excluir esta entrada" />}
    </Folha>
  );
}

export function FormCartao({
  visivel,
  inicial,
  onFechar,
  onSalvar,
}: {
  visivel: boolean;
  inicial?: Cartao | null;
  onFechar: () => void;
  onSalvar: (c: Cartao) => void;
}) {
  const editando = useEditando(visivel, inicial);
  const [nome, setNome] = useState('');
  const [final, setFinal] = useState('');
  const [limiteTxt, setLimiteTxt] = useState('');
  const [fechTxt, setFechTxt] = useState('10');
  const [vencTxt, setVencTxt] = useState('17');
  const [cor, setCor] = useState(CORES_CARTAO[0].cor);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (visivel) {
      setNome(inicial?.nome ?? '');
      setFinal(inicial?.final ?? '');
      setLimiteTxt(inicial && inicial.limite > 0 ? inicial.limite.toFixed(2).replace('.', ',') : '');
      setFechTxt(String(inicial?.fechamento ?? 10));
      setVencTxt(String(inicial?.vencimento ?? 17));
      setCor(inicial?.cor ?? CORES_CARTAO[0].cor);
      setErro('');
    }
  }, [visivel, inicial?.id]);

  const enviar = () => {
    const limite = limiteTxt.trim() === '' ? 0 : parseValor(limiteTxt);
    const fechamento = parseInt(fechTxt, 10);
    const vencimento = parseInt(vencTxt, 10);
    if (!nome.trim()) return setErro('Informe o nome do cartão (ex.: Nubank).');
    if (!(limite >= 0)) return setErro('Limite inválido.');
    if (!(fechamento >= 1 && fechamento <= 31)) return setErro('Dia de fechamento deve ser de 1 a 31.');
    if (!(vencimento >= 1 && vencimento <= 31)) return setErro('Dia de vencimento deve ser de 1 a 31.');
    onSalvar({ id: inicial?.id ?? novoId(), nome: nome.trim(), final: final.trim() || undefined, limite, fechamento, vencimento, cor });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>{editando ? 'Editar cartão de crédito' : 'Novo cartão de crédito'}</Text>
      <TextInput style={s.input} placeholder="Nome (ex.: Nubank, C6, Bradesco)" value={nome} onChangeText={setNome} />
      <TextInput style={s.input} placeholder="Últimos 4 dígitos (opcional)" keyboardType="number-pad" maxLength={4} value={final} onChangeText={setFinal} />
      <TextInput style={s.input} placeholder="Limite total (ex.: 10000,00)" keyboardType="decimal-pad" value={limiteTxt} onChangeText={setLimiteTxt} />
      <View style={[s.linha, { gap: 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[s.sub, { marginBottom: 4 }]}>Dia do fechamento</Text>
          <TextInput style={s.input} keyboardType="number-pad" maxLength={2} value={fechTxt} onChangeText={setFechTxt} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.sub, { marginBottom: 4 }]}>Dia do vencimento</Text>
          <TextInput style={s.input} keyboardType="number-pad" maxLength={2} value={vencTxt} onChangeText={setVencTxt} />
        </View>
      </View>
      <View style={s.chips}>
        {CORES_CARTAO.map((c) => (
          <Pressable key={c.cor} onPress={() => setCor(c.cor)} style={[s.chip, { borderColor: cor === c.cor ? c.cor : '#cbd5e1', borderWidth: cor === c.cor ? 3 : 1 }]}>
            <Text style={{ color: c.cor, fontWeight: '700' }}>● {c.nome}</Text>
          </Pressable>
        ))}
      </View>
      {editando && (
        <Text style={[s.sub, { marginTop: 10, fontSize: 12 }]}>
          Atenção: mudar o dia de fechamento ou de vencimento recalcula em qual fatura cada compra cai, inclusive as já lançadas.
        </Text>
      )}
      {!!erro && <Text style={{ color: COR.ruim, marginTop: 8 }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
    </Folha>
  );
}

export function FormCompra({
  visivel,
  cartoes,
  cartaoPadrao,
  inicial,
  onFechar,
  onSalvar,
  onExcluir,
}: {
  visivel: boolean;
  cartoes: Cartao[];
  cartaoPadrao?: string;
  inicial?: Compra | null;
  onFechar: () => void;
  onSalvar: (c: Compra) => void;
  onExcluir?: () => void;
}) {
  const editando = useEditando(visivel, inicial);
  const [cartaoId, setCartaoId] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [parcTxt, setParcTxt] = useState('1');
  const [data, setData] = useState('');
  const [categoria, setCategoria] = useState(categoriaPadrao());
  const [recorrente, setRecorrente] = useState(false);
  const [erro, setErro] = useState('');
  const [lendo, setLendo] = useState<number | null>(null);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    if (visivel) {
      setCartaoId(inicial?.cartaoId ?? cartaoPadrao ?? cartoes[0]?.id ?? '');
      setDescricao(inicial?.descricao ?? '');
      setValorTxt(inicial ? inicial.valor.toFixed(2).replace('.', ',') : '');
      setParcTxt(String(inicial?.parcelas ?? 1));
      setData(isoParaBR(inicial?.data ?? hojeISO()));
      setCategoria(inicial?.categoria ?? categoriaPadrao());
      setRecorrente(inicial?.recorrente ?? false);
      setErro('');
      setLendo(null);
      setAviso('');
    }
  }, [visivel, inicial?.id]);

  const escanear = async () => {
    setErro('');
    setAviso('');
    setLendo(0);
    try {
      const r = await escanearNota((p) => setLendo(p));
      if (!r) return;
      if (r.valor) setValorTxt(r.valor.toFixed(2).replace('.', ','));
      if (r.dataISO) setData(isoParaBR(r.dataISO));
      if (r.descricao) setDescricao(r.descricao);
      if (r.categoria) setCategoria(r.categoria);
      setParcTxt(String(r.parcelas ?? 1));
      setRecorrente(false);
      const achou = [r.valor && 'valor', r.dataISO && 'data', r.descricao && 'local', r.parcelas && 'parcelas'].filter(Boolean);
      setAviso(
        achou.length
          ? `${r.fonte === 'ia' ? '✨ Lido por IA' : 'Leitura simples'}: ${achou.join(', ')}. Confira os campos antes de salvar.`
          : 'Não consegui ler esta nota. Tente de novo com mais luz, a nota esticada e de cima, ou digite à mão.',
      );
    } catch {
      setErro('Não consegui ler a foto agora. Verifique a internet (a 1ª leitura baixa o idioma) ou digite à mão.');
    } finally {
      setLendo(null);
    }
  };

  const cartao = cartoes.find((c) => c.id === cartaoId);
  const valor = parseValor(valorTxt);
  const parcelas = recorrente ? 1 : Math.max(1, parseInt(parcTxt, 10) || 1);
  const iso = dataBRparaISO(data);
  const prim = cartao && iso ? faturaInicial(iso, cartao) : null;

  const enviar = () => {
    if (!cartao) return setErro('Escolha o cartão.');
    if (!descricao.trim()) return setErro('Informe a descrição da compra.');
    if (!(valor > 0)) return setErro('Informe um valor válido.');
    if (!recorrente && !(parcelas >= 1 && parcelas <= 60)) return setErro('Parcelas: de 1 a 60.');
    if (!iso) return setErro('Data inválida. Use DD/MM/AAAA.');
    onSalvar({ ...inicial, id: inicial?.id ?? novoId(), cartaoId: cartao.id, descricao: descricao.trim(), valor, parcelas, data: iso, categoria, recorrente });
  };

  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>{editando ? 'Editar compra no cartão' : 'Lançar compra no cartão'}</Text>
      <View style={[s.chips, { marginBottom: 10 }]}>
        {cartoes.map((c) => (
          <Pressable key={c.id} onPress={() => setCartaoId(c.id)} style={[s.chip, cartaoId === c.id && { backgroundColor: c.cor, borderColor: c.cor }]}>
            <Text style={{ color: cartaoId === c.id ? '#fff' : COR.txt }}>💳 {c.nome}</Text>
          </Pressable>
        ))}
      </View>
      {ocrDisponivel && !editando && (
        <Pressable
          onPress={lendo === null ? escanear : undefined}
          style={[s.chip, { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 12, marginBottom: 10, borderColor: COR.main }]}
        >
          <Text style={{ color: COR.main, fontWeight: '700' }}>
            {lendo === null ? '📷 Escanear nota fiscal' : `Lendo a nota… ${Math.round(lendo * 100)}%`}
          </Text>
        </Pressable>
      )}
      {!!aviso && <Text style={[s.sub, { marginBottom: 8 }]}>{aviso}</Text>}
      <TextInput style={s.input} placeholder="Descrição (ex.: Geladeira, Netflix)" value={descricao} onChangeText={setDescricao} />
      <TextInput
        style={s.input}
        placeholder={recorrente ? 'Valor mensal (ex.: 39,90)' : 'Valor TOTAL da compra (ex.: 1200,00)'}
        keyboardType="decimal-pad"
        value={valorTxt}
        onChangeText={setValorTxt}
      />
      {!recorrente && <TextInput style={s.input} placeholder="Número de parcelas (1 = à vista)" keyboardType="number-pad" maxLength={2} value={parcTxt} onChangeText={setParcTxt} />}
      <CampoData rotulo="Data da compra" value={data} onChange={setData} />
      <Chips valor={categoria} onChange={setCategoria} />
      <View style={[s.linha, { marginVertical: 12 }]}>
        <Text style={s.txt}>Recorrente (assinatura, todo mês)</Text>
        <Switch value={recorrente} onValueChange={setRecorrente} />
      </View>
      {valor > 0 && prim && (
        <Text style={[s.sub, { marginBottom: 8 }]}>
          {recorrente ? `${brl(valor)} por mês` : parcelas > 1 ? `${parcelas}x de ${brl(valorParcela(valor, parcelas, 2))}` : `À vista: ${brl(valor)}`} · 1ª fatura em {mesLabel(prim)}
        </Text>
      )}
      {!!erro && <Text style={{ color: COR.ruim }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
      {editando && onExcluir && <BotaoExcluir onPress={onExcluir} texto="Excluir esta compra" />}
    </Folha>
  );
}

/* --------------------------------------------------------------- REFERÊNCIAS DA SAÚDE FINANCEIRA */
export function FormLimites({ visivel, inicial, padrao, onFechar, onSalvar }: { visivel: boolean; inicial: Limites; padrao: Limites; onFechar: () => void; onSalvar: (l: Limites) => void }) {
  const [v, setV] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const paraTxt = (l: Limites) => [l.comprometAtencao * 100, l.comprometRuim * 100, l.poupancaMeta * 100, l.limiteCartao * 100, l.reservaMin, l.reservaMax].map((x) => String(Math.round(x * 10) / 10).replace('.', ','));
  useEffect(() => {
    if (visivel) {
      setV(paraTxt(inicial));
      setErro('');
    }
  }, [visivel]);
  const campos = ['Renda comprometida: amarelo a partir de (%)', 'Renda comprometida: vermelho a partir de (%)', 'Meta de poupança (% da renda)', 'Limite do cartão: alerta a partir de (%)', 'Reserva de emergência: mínimo (meses)', 'Reserva de emergência: ideal (meses)'];
  const enviar = () => {
    const n = v.map((x) => Number(x.replace(',', '.')));
    if (n.some((x) => !Number.isFinite(x) || x <= 0)) return setErro('Preencha todos os campos com números maiores que zero.');
    if (n[0] >= n[1] || n[1] > 100) return setErro('O amarelo precisa ser menor que o vermelho, e o vermelho no máximo 100%.');
    if (n[2] > 100 || n[3] > 100) return setErro('Percentuais no máximo 100%.');
    if (n[4] >= n[5]) return setErro('O mínimo de meses da reserva precisa ser menor que o ideal.');
    onSalvar({ ...inicial, comprometAtencao: n[0] / 100, comprometRuim: n[1] / 100, poupancaMeta: n[2] / 100, limiteCartao: n[3] / 100, reservaMin: n[4], reservaMax: n[5] });
  };
  return (
    <Folha visivel={visivel} onFechar={onFechar}>
      <Text style={s.titulo}>Referências da saúde financeira</Text>
      <Text style={[s.sub, { marginBottom: 8 }]}>Ajuste os limites à realidade de vocês. Valem para toda a casa.</Text>
      {campos.map((c, i) => (
        <View key={c}>
          <Text style={[s.sub, { marginBottom: 2 }]}>{c}</Text>
          <TextInput style={s.input} keyboardType="decimal-pad" value={v[i] ?? ''} onChangeText={(x) => setV((a) => a.map((y, j) => (j === i ? x : y)))} />
        </View>
      ))}
      {!!erro && <Text style={{ color: COR.ruim, marginTop: 4 }}>{erro}</Text>}
      <Botoes onFechar={onFechar} onOk={enviar} />
      <BotaoExcluir onPress={() => setV(paraTxt(padrao))} texto="Voltar aos valores sugeridos" />
    </Folha>
  );
}
