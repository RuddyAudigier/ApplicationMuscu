/** Plus grand côté gardé (px) : une capture d'appli reste lisible, agrandie sur le téléphone du coach. */
const MAX_SIDE = 1400;
const QUALITY = 0.78;

/** Décode l'image ; `<img>` en secours pour les Safari dont `createImageBitmap` refuse les options. */
async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      throw new Error('Image illisible : choisis une photo ou une capture d’écran (JPEG, PNG).');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Photo ou capture réduite en JPEG (environ 100 à 250 Ko). L'image est redessinée : la position GPS
 * et les autres informations cachées de la photo ne sont pas envoyées.
 */
export async function compressImage(file: Blob): Promise<Blob> {
  const bitmap = await decode(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image impossible à préparer sur cet appareil.');
    // Fond noir : une capture PNG transparente n'a pas d'équivalent en JPEG.
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/jpeg', QUALITY); });
    if (!blob) throw new Error('Image impossible à préparer sur cet appareil.');
    return blob;
  } finally {
    if ('close' in bitmap) bitmap.close();
  }
}
