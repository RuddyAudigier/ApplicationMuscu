/*
 * Captures nutrition fictives, dessinées à la lecture : la base locale n'en garde qu'une courte
 * description (`demo:…`), une vraie image par capture remplirait le stockage du navigateur.
 */

/** Écran d'appli de suivi : repas ou total du jour, calories, protéines / glucides / lipides (% de l'objectif). */
export const demoAppCapture = (title: string, kcal: number, p: number, g: number, l: number): string =>
  `demo:app:${title}:${String(kcal)}:${String(p)}:${String(g)}:${String(l)}`;
/** Photo d'assiette. */
export const demoPhotoCapture = (title: string): string => `demo:photo:${title}`;

const svg = (body: string, bg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 360 640" font-family="sans-serif">`
    + `<rect width="360" height="640" fill="${bg}"/>${body}</svg>`)}`;

const esc = (s: string): string => s.replace(/[&<>"]/g, '');

function app(title: string, kcal: number, macros: [string, number, string][]): string {
  const bars = macros.map(([name, pct, color], i) => {
    const y = 330 + i * 90;
    return `<text x="32" y="${String(y)}" font-size="26" fill="#0a0a0a">${name}</text>`
      + `<text x="328" y="${String(y)}" font-size="24" fill="#57534e" text-anchor="end">${String(pct)} %</text>`
      + `<rect x="32" y="${String(y + 16)}" width="296" height="18" rx="9" fill="#e7e5e4"/>`
      + `<rect x="32" y="${String(y + 16)}" width="${String(Math.round(2.96 * Math.min(100, pct)))}" height="18" rx="9" fill="${color}"/>`;
  }).join('');
  return svg(
    `<text x="32" y="80" font-size="30" font-weight="700" fill="#57534e">${esc(title)}</text>`
    + `<text x="32" y="180" font-size="84" font-weight="700" fill="#0a0a0a">${kcal.toLocaleString('fr-FR')}</text>`
    + `<text x="32" y="228" font-size="30" fill="#57534e">kcal</text>${bars}`, '#f5f5f4');
}

function photo(title: string): string {
  return svg(
    '<circle cx="180" cy="290" r="150" fill="#f5f5f4"/><circle cx="180" cy="290" r="118" fill="#e7e5e4"/>'
    + '<path d="M180 290 L180 172 A118 118 0 0 1 282 349 Z" fill="#a16207"/>'
    + '<path d="M180 290 L282 349 A118 118 0 0 1 78 349 Z" fill="#fef3c7"/>'
    + '<path d="M180 290 L78 349 A118 118 0 0 1 180 172 Z" fill="#4d7c0f"/>'
    + `<text x="180" y="560" font-size="40" font-weight="700" fill="#f5f5f4" text-anchor="middle">${esc(title)}</text>`, '#3b2f26');
}

/** Image affichable d'une capture enregistrée (data URL gardée telle quelle). */
export function captureUrl(image: string): string {
  if (!image.startsWith('demo:')) return image;
  const [, kind, title = '', kcal, p, g, l] = image.split(':');
  return kind === 'app'
    ? app(title, Number(kcal), [['Protéines', Number(p), '#2563eb'], ['Glucides', Number(g), '#f59e0b'], ['Lipides', Number(l), '#16a34a']])
    : photo(title);
}
