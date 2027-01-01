import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { FormLimites } from './Forms';
import { Dados } from './core';
import { LIMITES_PADRAO, Limites, analisarSaude, corNivel, emojiNivel, limitesDe } from './indicadoresSaude';
import { AvisoSetup } from './TelasPessoal';
import { NavMes } from './Telas';
import { COR, s } from './ui';

export function Saude({ dados, mes, setMes, onSalvarLimites }: { dados: Dados; mes: string; setMes: (m: string) => void; onSalvarLimites: (l: Limites) => void }) {
  const [ajustando, setAjustando] = useState(false);
  if (!dados.pessoalOk) return <AvisoSetup texto="Ative a parte pessoal (veja o README) para usar o painel de saúde financeira." />;
  const a = analisarSaude(dados, mes);
  return (
    <View style={{ flex: 1 }}>
      <NavMes mes={mes} setMes={setMes} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
        <View style={[s.card, { borderLeftWidth: 6, borderLeftColor: corNivel(a.geral) }]}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: corNivel(a.geral) }}>
            {emojiNivel(a.geral)} {a.titulo}
          </Text>
          <Text style={[s.txt, { marginTop: 4 }]}>{a.resumo}</Text>
        </View>

        {a.indicadores.map((i) => (
          <View key={i.id} style={[s.card, { borderLeftWidth: 4, borderLeftColor: corNivel(i.nivel) }]}>
            <View style={s.linha}>
              <Text style={[s.txt, { fontWeight: '700', flex: 1 }]}>
                {i.emoji} {i.titulo}
              </Text>
              <Text style={{ fontSize: 20, fontWeight: '800', color: corNivel(i.nivel) }}>{i.destaque}</Text>
            </View>
            <Text style={[s.sub, { marginTop: 4, color: COR.txt }]}>{i.texto}</Text>
            {!!i.dica && <Text style={[s.sub, { marginTop: 4 }]}>💡 {i.dica}</Text>}
          </View>
        ))}

        <Pressable style={[s.btnBloco, { backgroundColor: '#e0e7ff' }]} onPress={() => setAjustando(true)}>
          <Text style={{ color: COR.main, fontWeight: '700' }}>⚙️ Ajustar referências</Text>
        </Pressable>
        <Text style={[s.sub, { fontSize: 11, textAlign: 'center', marginTop: 8 }]}>
          Os indicadores usam só o que vocês lançaram no app e limites de referência gerais (como 70% da renda, 10% a 20% de poupança e 3 a 6 meses de reserva). Não são recomendação de investimento; para isso, consultem um profissional.
        </Text>
      </ScrollView>
      <FormLimites
        visivel={ajustando}
        inicial={limitesDe(dados.contas)}
        padrao={LIMITES_PADRAO}
        onFechar={() => setAjustando(false)}
        onSalvar={(l) => {
          onSalvarLimites(l);
          setAjustando(false);
        }}
      />
    </View>
  );
}
