// Versão nativa (Android/iOS via Expo): leitura de nota só existe no site/PWA por enquanto.
import type { DadosNota } from './nota';

export const ocrDisponivel = false;

export async function escanearNota(_onProgresso?: (p: number) => void): Promise<DadosNota | null> {
  return null;
}
