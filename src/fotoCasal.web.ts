// Foto do casal no navegador/PWA: abre a galeria (ou câmera), recorta em quadrado e reduz (JPEG leve).
export const fotoDisponivel = true;

export function escolherFotoCasal(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);
      try {
        const bmp = await createImageBitmap(file);
        const lado = Math.min(bmp.width, bmp.height);
        const alvo = Math.min(480, lado);
        const c = document.createElement('canvas');
        c.width = c.height = alvo;
        c.getContext('2d')!.drawImage(bmp, (bmp.width - lado) / 2, (bmp.height - lado) / 2, lado, lado, 0, 0, alvo, alvo);
        resolve(c.toDataURL('image/jpeg', 0.8));
      } catch {
        resolve(null);
      }
    };
    input.oncancel = () => {
      resolve(null);
      input.remove();
    };
    document.body.appendChild(input);
    input.click();
  });
}
