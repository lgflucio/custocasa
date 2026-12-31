// Leitura de nota fiscal no navegador/PWA: abre a câmera (ou galeria), faz OCR no próprio aparelho
// (tesseract.js) e devolve valor, data e estabelecimento sugeridos. A foto não é enviada a nenhum servidor;
// só o modelo de idioma do OCR é baixado na primeira vez.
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

export async function escanearNota(onProgresso?: (p: number) => void): Promise<DadosNota | null> {
  const file = await escolherArquivo();
  if (!file) return null;
  const canvas = await prepararImagem(file);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('por', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgresso?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(canvas);
    return interpretarNota(data.text);
  } finally {
    await worker.terminate();
  }
}
