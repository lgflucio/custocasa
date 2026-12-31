// Fotos no navegador/PWA: abre a galeria (ou câmera), recorta e reduz (JPEG leve).
// 'perfil' = quadrada 480px (foto do casal); 'fundo' = retrato 3:4 720x960 (plano de fundo da tela inicial).
export const fotoDisponivel = true;

export function escolherFotoCasal(formato: 'perfil' | 'fundo' = 'perfil'): Promise<string | null> {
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
        const prop = formato === 'fundo' ? 3 / 4 : 1;
        // maior recorte centralizado com a proporção desejada
        let sw = bmp.width;
        let sh = sw / prop;
        if (sh > bmp.height) {
          sh = bmp.height;
          sw = sh * prop;
        }
        const larg = Math.min(formato === 'fundo' ? 720 : 480, Math.round(sw));
        const c = document.createElement('canvas');
        c.width = larg;
        c.height = Math.round(larg / prop);
        c.getContext('2d')!.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', formato === 'fundo' ? 0.7 : 0.8));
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
