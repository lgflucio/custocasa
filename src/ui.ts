import { Platform, StyleSheet } from 'react-native';

export const COR = { bg: '#f1f5f9', card: '#fff', txt: '#0f172a', sub: '#64748b', main: '#4f46e5', ruim: '#dc2626', bom: '#16a34a', aviso: '#f59e0b' };

export const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.bg },
  centro: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: Platform.OS === 'android' ? 40 : 16 },
  seta: { padding: 8 },
  setaTxt: { fontSize: 32, color: COR.main },
  mes: { fontSize: 20, fontWeight: '700', color: COR.txt },
  abas: { flexDirection: 'row', marginHorizontal: 16, marginTop: 8, backgroundColor: '#e2e8f0', borderRadius: 12, padding: 4 },
  aba: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  abaOn: { backgroundColor: COR.main },
  abaTxt: { fontWeight: '600', color: COR.txt },
  card: { backgroundColor: COR.card, borderRadius: 16, padding: 16, marginBottom: 12 },
  grande: { fontSize: 34, fontWeight: '800', color: COR.txt, marginVertical: 4 },
  valor: { fontSize: 16, fontWeight: '700', color: COR.txt, marginVertical: 4 },
  txt: { fontSize: 15, color: COR.txt },
  sub: { fontSize: 13, color: COR.sub },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  barraFundo: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  barra: { height: 8, borderRadius: 4 },
  fab: { position: 'absolute', right: 20, bottom: 28, width: 60, height: 60, borderRadius: 30, backgroundColor: COR.main, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  fabTxt: { color: '#fff', fontSize: 30, marginTop: -2 },
  fundoModal: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end', alignItems: 'center' },
  modal: { backgroundColor: '#fff', width: '100%', maxWidth: 640, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
  titulo: { fontSize: 20, fontWeight: '700', marginBottom: 12, color: COR.txt },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 12, fontSize: 16, marginBottom: 10, backgroundColor: '#fff' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  btn: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 12 },
  // botão de largura total dentro de listas/telas com rolagem (flex: 1 faria a altura colapsar)
  btnBloco: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, minHeight: 48, borderRadius: 12 },
  cheio: { flex: 1, justifyContent: 'center', padding: 24, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
