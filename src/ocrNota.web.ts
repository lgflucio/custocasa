// Leitura de nota fiscal no navegador/PWA: abre a câmera (ou galeria) e lê a nota.
// 1) Preferência: IA (Gemini) pela Edge Function "ler-nota" do Supabase; a foto é enviada ao Google.
// 2) Reserva: OCR no próprio aparelho (tesseract.js), se a função não existir ou falhar.
import { NUVEM, supabase } from './backend';
import { CATEGORIAS } from './core';
import { DadosNota, interpretarNota } from './nota';

export const ocrDisponivel = true;

function escolherArquivo(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    };
    input.oncancel = () => {
      resolve(null);
      input.remove();
    };
    document.body.appendChild(input);
    input.click();
  });
}

// Reduz fotos grandes e converte para tons de cinza com contraste: melhora o OCR e acelera.
async function prepararImagem(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const maxLado = 1800;
  const k = Math.min(1, maxLado / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    const v = Math.max(0, Math.min(255, (g - 128) * 1.4 + 128));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Foto colorida reduzida (JPEG) para enviar à IA.
async function imagemParaIA(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

async function lerComIA(file: File): Promise<DadosNota | null> {
  if (!NUVEM || !supabase) return null;
  const imagem = await imagemParaIA(file);
  const { data, error } = await supabase.functions.invoke('ler-nota', { body: { imagem, mime: 'image/jpeg' } });
  if (error || !data || data.erro) return null;
  const valor = typeof data.total === 'number' && data.total > 0 ? data.total : undefined;
  const dataISO = typeof data.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.data) ? data.data : undefined;
  const categoria = CATEGORIAS.some((c) => c.id === data.categoria) ? (data.categoria as string) : undefined;
  const parcelas = Number.isInteger(data.parcelas) && data.parcelas > 1 && data.parcelas <= 60 ? (data.parcelas as number) : undefined;
  const descricao = typeof data.estabelecimento === 'string' && data.estabelecimento.trim() ? data.estabelecimento.trim().slice(0, 40) : undefined;
  if (!valor && !dataISO && !descricao) return null;
  return { texto: '', valor, dataISO, descricao, categoria, parcelas, fonte: 'ia' };
}

export async function escanearNota(onProgresso?: (p: number) => void): Promise<DadosNota | null> {
  const file = await escolherArquivo();
  if (!file) return null;
  try {
    const ia = await lerComIA(file);
    if (ia) return ia;
  } catch {
    // sem rede para a IA ou função indisponível: segue para o OCR local
  }
  const canvas = await prepararImagem(file);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('por', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgresso?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(canvas);
    return { ...interpretarNota(data.text), fonte: 'ocr' };
  } finally {
    await worker.terminate();
  }
}
