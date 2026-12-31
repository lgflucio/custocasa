// Avisos diários de contas (a vencer em 5 dias e atrasadas) por notificação push.
// Cada aparelho se inscreve aqui; a função "avisos-diarios" do Supabase envia todo dia de manhã.
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { supabase } from './backend';
import { COR, s } from './ui';

const b64ParaBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

type Estado = 'carregando' | 'sem-suporte' | 'bloqueado' | 'desligado' | 'ligado';

export function AvisosPush({ casaId }: { casaId: string }) {
  const [estado, setEstado] = useState<Estado>('carregando');
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hora, setHora] = useState(8);
  const [minuto, setMinuto] = useState(0);

  useEffect(() => {
    (async () => {
      if (!supabase || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setEstado('sem-suporte');
      if (Notification.permission === 'denied') return setEstado('bloqueado');
      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setEstado(sub && Notification.permission === 'granted' ? 'ligado' : 'desligado');
        if (sub) {
          const { data } = await supabase.from('push_subs').select('hora,minuto').eq('endpoint', sub.endpoint).maybeSingle();
          if (data?.hora != null) setHora(data.hora);
          if (data?.minuto != null) setMinuto(data.minuto);
        }
      } catch {
        setEstado('sem-suporte');
      }
    })();
  }, []);

  const ativar = async () => {
    setOcupado(true);
    setMsg('');
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setEstado(perm === 'denied' ? 'bloqueado' : 'desligado');
        return;
      }
      const { data, error } = await supabase!.functions.invoke('avisos-diarios', { body: { acao: 'chave' } });
      if (error || !data?.chave) throw new Error('Os avisos ainda não foram ativados no servidor.');
      const antiga = await reg.pushManager.getSubscription();
      if (antiga) await antiga.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ParaBytes(data.chave) });
      const j = sub.toJSON();
      const { error: e2 } = await supabase!
        .from('push_subs')
        .upsert({ casa_id: casaId, endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth }, { onConflict: 'endpoint' });
      if (e2) throw new Error(e2.message);
      setEstado('ligado');
      setMsg('Avisos ativados neste aparelho.');
    } catch (e: any) {
      setMsg(e?.message ?? 'Não foi possível ativar os avisos.');
    } finally {
      setOcupado(false);
    }
  };

  const desativar = async () => {
    setOcupado(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await supabase!.from('push_subs').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      setEstado('desligado');
      setMsg('Avisos desativados neste aparelho.');
    } catch (e: any) {
      setMsg(e?.message ?? 'Não foi possível desativar.');
    } finally {
      setOcupado(false);
    }
  };

  // Passos de 5 em 5 minutos (o agendador do servidor roda a cada 5 min)
  const mudaHorario = async (totalMin: number) => {
    const t = ((totalMin % 1440) + 1440) % 1440;
    const nova = Math.floor(t / 60);
    const novoMin = t % 60;
    setHora(nova);
    setMinuto(novoMin);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const { error } = await supabase!.from('push_subs').update({ hora: nova, minuto: novoMin }).eq('endpoint', sub.endpoint);
    setMsg(error ? 'Não foi possível salvar o horário.' : `Horário salvo: avisos às ${String(nova).padStart(2, '0')}:${String(novoMin).padStart(2, '0')} (horário de Brasília).`);
  };

  const testar = async () => {
    setOcupado(true);
    setMsg('');
    const { data, error } = await supabase!.functions.invoke('avisos-diarios', { body: { acao: 'teste' } });
    setOcupado(false);
    setMsg(error ? 'Não foi possível enviar o teste.' : data?.enviados ? 'Aviso de teste enviado. Ele deve chegar em instantes.' : 'Nenhum aparelho inscrito encontrado.');
  };

  return (
    <View style={s.card}>
      <Text style={s.titulo}>🔔 Avisos de contas</Text>
      <Text style={[s.sub, { marginBottom: 8 }]}>
        Todo dia, no horário que você escolher, você recebe uma notificação com as contas que vencem nos próximos 5 dias e as que estão atrasadas.
      </Text>
      {estado === 'carregando' && <Text style={s.sub}>Verificando…</Text>}
      {estado === 'sem-suporte' && (
        <Text style={s.txt}>
          Este aparelho não permite avisos aqui. No iPhone, instale o app na tela inicial (Compartilhar → Adicionar à Tela de Início) e abra por lá. No Android, use o Chrome.
        </Text>
      )}
      {estado === 'bloqueado' && <Text style={s.txt}>As notificações estão bloqueadas para este app. Libere nas configurações do aparelho ou do navegador e volte aqui.</Text>}
      {estado === 'desligado' && (
        <Pressable style={[s.btnBloco, { backgroundColor: COR.main, opacity: ocupado ? 0.6 : 1 }]} onPress={ativar} disabled={ocupado}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Ativar avisos neste aparelho</Text>
        </Pressable>
      )}
      {estado === 'ligado' && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: COR.bom, fontWeight: '700' }}>✓ Avisos ativos neste aparelho</Text>
          <View style={[s.linha, { gap: 10 }]}>
            <Text style={s.txt}>Horário do aviso</Text>
            <View style={[s.linha, { gap: 14, justifyContent: 'flex-end' }]}>
              <Pressable onPress={() => mudaHorario(hora * 60 + minuto - 5)} style={[s.chip, { paddingHorizontal: 16 }]} accessibilityLabel="5 minutos antes">
                <Text style={{ fontSize: 18, color: COR.main, fontWeight: '800' }}>−</Text>
              </Pressable>
              <Text style={{ fontSize: 18, fontWeight: '800', color: COR.txt, minWidth: 64, textAlign: 'center' }}>{String(hora).padStart(2, '0')}:{String(minuto).padStart(2, '0')}</Text>
              <Pressable onPress={() => mudaHorario(hora * 60 + minuto + 5)} style={[s.chip, { paddingHorizontal: 16 }]} accessibilityLabel="5 minutos depois">
                <Text style={{ fontSize: 18, color: COR.main, fontWeight: '800' }}>＋</Text>
              </Pressable>
            </View>
          </View>
          <Text style={[s.sub, { fontSize: 12 }]}>Horário de Brasília. O aviso chega todo dia nessa hora.</Text>
          <Pressable style={[s.btnBloco, { backgroundColor: '#e0e7ff', paddingVertical: 10, opacity: ocupado ? 0.6 : 1 }]} onPress={testar} disabled={ocupado}>
            <Text style={{ color: COR.main, fontWeight: '700' }}>Enviar aviso de teste</Text>
          </Pressable>
          <Pressable onPress={desativar} disabled={ocupado}>
            <Text style={{ color: COR.ruim, textAlign: 'center' }}>Desativar neste aparelho</Text>
          </Pressable>
        </View>
      )}
      {!!msg && <Text style={[s.sub, { marginTop: 8 }]}>{msg}</Text>}
    </View>
  );
}
