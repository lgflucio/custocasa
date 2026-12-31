import { createElement } from 'react';
import { Platform, Text, TextInput, View } from 'react-native';
import { dataBRparaISO, isoParaBR, maskDataBR } from './core';
import { COR, s } from './ui';

// Campo de data. O valor continua em DD/MM/AAAA (como o resto do app usa);
// na web vira um <input type="date"> (calendário do aparelho), no nativo mantém a digitação com máscara.
export function CampoData({ rotulo, value, onChange }: { rotulo: string; value: string; onChange: (br: string) => void }) {
  if (Platform.OS === 'web') {
    return (
      <View style={{ marginBottom: 10 }}>
        {!!rotulo && <Text style={[s.sub, { marginBottom: 4 }]}>{rotulo}</Text>}
        {createElement('input', {
          type: 'date',
          value: dataBRparaISO(value) ?? '',
          min: '2000-01-01',
          max: '2099-12-31',
          'aria-label': rotulo,
          onChange: (e: { target: { value: string } }) => onChange(e.target.value ? isoParaBR(e.target.value) : ''),
          style: {
            boxSizing: 'border-box',
            width: '100%',
            minHeight: 48,
            padding: 12,
            fontSize: 16,
            fontFamily: 'inherit',
            color: COR.txt,
            backgroundColor: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: 12,
          },
        })}
      </View>
    );
  }
  return (
    <TextInput
      style={s.input}
      placeholder={rotulo ? `${rotulo} (DD/MM/AAAA)` : 'DD/MM/AAAA'}
      keyboardType="number-pad"
      maxLength={10}
      value={value}
      onChangeText={(t) => onChange(maskDataBR(t))}
    />
  );
}
