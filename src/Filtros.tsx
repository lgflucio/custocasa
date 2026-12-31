// Filtro reutilizável (texto + data) para as listas de despesas, entradas, cartões e relatórios.
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { dataBRparaISO, maskDataBR } from './core';
import { COR, s } from './ui';

export type Filtro = { texto: string; de: string; ate: string };
export const FILTRO_VAZIO: Filtro = { texto: '', de: '', ate: '' };

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Datas só valem quando completas e existentes (DD/MM/AAAA). Só "De" preenchido = aquele dia.
export function periodo(f: Filtro): { de: string | null; ate: string | null } {
  const de = dataBRparaISO(f.de);
  const ate = dataBRparaISO(f.ate);
  if (de && !ate && f.ate.length === 0) return { de, ate: de };
  if (!de && ate) return { de: null, ate };
  return { de, ate };
}

export const filtroAtivo = (f: Filtro) => f.texto.trim() !== '' || periodo(f).de !== null || periodo(f).ate !== null;

export function passaFiltro(f: Filtro, dataISO: string, textos: string[]): boolean {
  const { de, ate } = periodo(f);
  if (de && dataISO < de) return false;
  if (ate && dataISO > ate) return false;
  const q = semAcento(f.texto.trim());
  if (q && !semAcento(textos.join(' ')).includes(q)) return false;
  return true;
}

export function FiltroBusca({
  filtro,
  onChange,
  placeholder = 'Buscar por descrição…',
}: {
  filtro: Filtro;
  onChange: (f: Filtro) => void;
  placeholder?: string;
}) {
  const ativo = filtroAtivo(filtro);
  const [aberto, setAberto] = useState(false);
  const mostra = aberto || ativo;
  return (
    <View style={[s.card, { paddingVertical: 12, borderWidth: 2, borderColor: ativo ? COR.main : '#c7d2fe', backgroundColor: ativo ? '#eef2ff' : '#fff' }]}>
      <Pressable onPress={() => setAberto(!mostra)} style={s.linha} accessibilityLabel="Filtrar">
        <Text style={{ color: COR.main, fontWeight: '800', fontSize: 15 }}>🔎 {ativo ? 'Filtro ativo' : 'Filtrar por data ou texto'}</Text>
        <Text style={{ color: COR.main }}>{mostra ? '▲' : '▼'}</Text>
      </Pressable>
      {mostra && (
        <View style={{ marginTop: 10 }}>
          <TextInput style={s.input} placeholder={placeholder} value={filtro.texto} onChangeText={(t) => onChange({ ...filtro, texto: t })} />
          <View style={[s.linha, { gap: 10 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.sub, { marginBottom: 4 }]}>Data (ou de)</Text>
              <TextInput
                style={s.input}
                placeholder="DD/MM/AAAA"
                keyboardType="number-pad"
                maxLength={10}
                value={filtro.de}
                onChangeText={(t) => onChange({ ...filtro, de: maskDataBR(t) })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.sub, { marginBottom: 4 }]}>Até (opcional)</Text>
              <TextInput
                style={s.input}
                placeholder="DD/MM/AAAA"
                keyboardType="number-pad"
                maxLength={10}
                value={filtro.ate}
                onChangeText={(t) => onChange({ ...filtro, ate: maskDataBR(t) })}
              />
            </View>
          </View>
          <Text style={[s.sub, { fontSize: 11 }]}>Só a primeira data = aquele dia. Com as duas = o período.</Text>
          {ativo && (
            <Pressable onPress={() => onChange(FILTRO_VAZIO)} style={{ marginTop: 8 }}>
              <Text style={{ color: COR.ruim, fontWeight: '600' }}>Limpar filtro</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
