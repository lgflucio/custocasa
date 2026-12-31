import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, SafeAreaView, Text, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { Casa, NUVEM, backendLocal, backendNuvem, criarCasa, entrarNaCasa, minhaCasa, supabase } from './src/backend';
import Principal from './src/Principal';
import { conviteGuardado, limparConvite, linkDeConvite } from './src/convite';
import { COR, s } from './src/ui';

export default function App() {
  return (
    <>
      <StatusBar style="dark" />
      {NUVEM ? <ComNuvem /> : <Local />}
    </>
  );
}

function Local() {
  const backend = useMemo(() => backendLocal(), []);
  return (
    <Principal
      backend={backend}
      rodape={{
        titulo: 'Modo local',
        linhas: ['Os dados ficam só neste aparelho.', 'Para compartilhar com mais pessoas, configure o Supabase (veja o README).'],
      }}
    />
  );
}

function ComNuvem() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [casa, setCasa] = useState<Casa | null | undefined>(undefined);

  useEffect(() => {
    supabase!.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase!.auth.onAuthStateChange((_e, sess) => setSessao(sess));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessao) return setCasa(undefined);
    minhaCasa()
      .then(setCasa)
      .catch(() => setCasa(null));
  }, [sessao?.user.id]);

  const backend = useMemo(() => (casa ? backendNuvem(casa.id) : null), [casa?.id]);
  useEffect(() => {
    if (casa) limparConvite();
  }, [casa?.id]);

  if (sessao === undefined) return <Msg txt="Carregando…" />;
  if (!sessao) return <Login />;
  if (casa === undefined) return <Msg txt="Carregando…" />;
  if (!casa) return <EscolherCasa email={sessao.user.email ?? ''} onPronta={setCasa} />;

  return (
    <Principal
      backend={backend!}
      rodape={{
        titulo: casa.nome,
        casaId: casa.id,
        linhas: [`Conectado como ${sessao.user.email}`, `Código de convite: ${casa.codigo}`, 'Passe este código para quem vai usar a mesma casa.'],
        convite: { casa: casa.nome, codigo: casa.codigo, link: linkDeConvite(casa.codigo) },
        sair: () => supabase!.auth.signOut(),
      }}
    />
  );
}

const Msg = ({ txt }: { txt: string }) => (
  <SafeAreaView style={s.tela}>
    <Text style={[s.sub, { margin: 40, textAlign: 'center' }]}>{txt}</Text>
  </SafeAreaView>
);

function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const convite = useMemo(() => conviteGuardado(), []);
  const [criar, setCriar] = useState(!!convite);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const enviar = async () => {
    setBusy(true);
    setMsg('');
    const cred = { email: email.trim(), password: senha };
    const { data, error } = criar ? await supabase!.auth.signUp(cred) : await supabase!.auth.signInWithPassword(cred);
    setBusy(false);
    if (error) setMsg(error.message);
    else if (criar && !data.session) setMsg('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.');
  };

  return (
    <SafeAreaView style={s.tela}>
      <View style={s.cheio}>
        <Text style={[s.grande, { textAlign: 'center' }]}>🏠 CustoCasa</Text>
        <Text style={[s.sub, { textAlign: 'center', marginBottom: 20 }]}>{criar ? 'Criar conta' : 'Entrar'}</Text>
        {!!convite && (
          <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: COR.bom }]}>
            <Text style={s.txt}>Você recebeu um convite para entrar numa casa. Crie sua conta (ou entre, se já tiver) e você já entra nela automaticamente.</Text>
          </View>
        )}
        <TextInput style={s.input} placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={s.input} placeholder="Senha (mín. 6 caracteres)" secureTextEntry value={senha} onChangeText={setSenha} onSubmitEditing={enviar} />
        {!!msg && <Text style={{ color: COR.ruim, marginBottom: 10 }}>{msg}</Text>}
        <Pressable style={[s.btn, { backgroundColor: COR.main, flex: 0, opacity: busy ? 0.6 : 1 }]} disabled={busy} onPress={enviar}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{criar ? 'Criar conta' : 'Entrar'}</Text>
        </Pressable>
        <Pressable onPress={() => setCriar(!criar)} style={{ marginTop: 16 }}>
          <Text style={{ color: COR.main, textAlign: 'center' }}>{criar ? 'Já tenho conta' : 'Não tenho conta — criar'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function EscolherCasa({ email, onPronta }: { email: string; onPronta: (c: Casa) => void }) {
  const [nome, setNome] = useState('Nossa casa');
  const [codigo, setCodigo] = useState(() => conviteGuardado());
  const [liberacao, setLiberacao] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // veio por link de convite: já tenta entrar na casa
    if (codigo) rodar(() => entrarNaCasa(codigo));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rodar = async (fn: () => Promise<Casa>) => {
    setBusy(true);
    setMsg('');
    try {
      onPronta(await fn());
    } catch (e: any) {
      setMsg(e.message ?? 'Erro');
    }
    setBusy(false);
  };

  return (
    <SafeAreaView style={s.tela}>
      <View style={s.cheio}>
        <Text style={s.titulo}>Sua casa</Text>
        <Text style={[s.sub, { marginBottom: 16 }]}>Conectado como {email}. Uma pessoa cria a casa; a outra entra com o código de convite.</Text>

        <View style={s.card}>
          <Text style={s.txt}>Criar casa nova</Text>
          <TextInput style={[s.input, { marginTop: 8 }]} placeholder="Nome da casa" value={nome} onChangeText={setNome} />
          <TextInput style={s.input} placeholder="Código de liberação (quem indicou o app te passa)" autoCapitalize="none" value={liberacao} onChangeText={setLiberacao} />
          <Pressable style={[s.btnBloco, { backgroundColor: COR.main }]} disabled={busy} onPress={() => rodar(() => criarCasa(nome, liberacao))}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Criar</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={s.txt}>Entrar com código de convite</Text>
          <TextInput style={[s.input, { marginTop: 8 }]} placeholder="Código (ex.: a1b2c3d4)" autoCapitalize="none" value={codigo} onChangeText={setCodigo} />
          <Pressable style={[s.btnBloco, { backgroundColor: COR.bom }]} disabled={busy} onPress={() => rodar(() => entrarNaCasa(codigo))}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Entrar</Text>
          </Pressable>
        </View>

        {!!msg && <Text style={{ color: COR.ruim }}>{msg}</Text>}
        <Pressable onPress={() => supabase!.auth.signOut()} style={{ marginTop: 12 }}>
          <Text style={{ color: COR.sub, textAlign: 'center' }}>Sair</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
