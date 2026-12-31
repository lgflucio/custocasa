// Link de convite: https://<site>/?convite=CODIGO  (a pessoa cria a conta e já entra na casa)
import { Platform } from 'react-native';

const CHAVE = 'custocasa:convite';
const web = Platform.OS === 'web' && typeof window !== 'undefined';

// Lê o código do link (e guarda, para sobreviver ao cadastro/login). Tira o ?convite= da barra de endereço.
export function conviteGuardado(): string {
  if (!web) return '';
  try {
    const url = new URL(window.location.href);
    const cod = url.searchParams.get('convite');
    if (cod) {
      localStorage.setItem(CHAVE, cod.trim().toLowerCase());
      url.searchParams.delete('convite');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    return localStorage.getItem(CHAVE) ?? '';
  } catch {
    return '';
  }
}

export function limparConvite() {
  if (web) {
    try {
      localStorage.removeItem(CHAVE);
    } catch {}
  }
}

export const linkDeConvite = (codigo: string) => (web ? `${window.location.origin}/?convite=${encodeURIComponent(codigo)}` : '');

export async function compartilharConvite(casa: string, codigo: string): Promise<string> {
  const link = linkDeConvite(codigo);
  const texto = `Entre na nossa casa no CustoCasa 🏠 (${casa}).${link ? `\nAbra o link, crie sua conta e pronto: ${link}` : ''}\nCódigo de convite: ${codigo}`;
  if (web) {
    try {
      if ((navigator as any).share) {
        await (navigator as any).share({ text: texto });
        return 'Convite enviado.';
      }
      await navigator.clipboard.writeText(texto);
      return 'Convite copiado! Cole numa conversa para enviar.';
    } catch {
      return 'Não foi possível compartilhar. Copie o link manualmente.';
    }
  }
  return texto;
}
