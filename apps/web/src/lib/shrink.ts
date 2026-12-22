/** Hace liviana una imagen antes de subirla a Supabase: máximo `max` px y WebP o JPG. Si no gana espacio, devuelve la misma. */
export async function shrinkImage(file: File, max = 1920): Promise<File> {
  if (!/^image\/(png|jpe?g|webp|heic|heif)$/.test(file.type) || file.size < 250_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    let clear = false;
    if (file.type !== 'image/jpeg') {
      const d = g.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length && !clear; i += 4) clear = d[i] < 250;
    }
    const to = (type: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));
    let b = await to('image/webp', 0.86);
    // El iPhone no siempre sabe hacer WebP: con fondo sólido va en JPG; con transparencia, en PNG más pequeño.
    if (b?.type !== 'image/webp') b = clear ? await to('image/png') : await to('image/jpeg', 0.86);
    if (!b || b.size > file.size * 0.9) return file;
    const ext = b.type === 'image/webp' ? 'webp' : b.type === 'image/jpeg' ? 'jpg' : 'png';
    return new File([b], file.name.replace(/\.[^.]+$/, '') + `.${ext}`, { type: b.type });
  } catch {
    return file;
  }
}
