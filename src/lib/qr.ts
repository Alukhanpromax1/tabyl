import QRCode from 'qrcode';

export const BRAND = { primary: '#0E6E6E', ink: '#0B3F3F', soft: '#E3F1F0' };

const PIN = 'M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z';
const HOUSE = 'M100 54 137 85v34H63V85Z';

/** Draw the Tabyl mark (pin with a house) centred at (cx, cy) with height h. */
export function drawMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number, color = BRAND.primary) {
  const s = h / 210;
  ctx.save();
  ctx.translate(cx - 100 * s, cy - 105 * s);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(PIN));
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  const house = new Path2D(HOUSE);
  ctx.fill(house);
  ctx.stroke(house);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(91, 97, 18, 22, 4);
  ctx.fill();
  ctx.restore();
}

/**
 * A real, scannable QR (error correction H, so the centre logo — ~20% of the width — is safe),
 * drawn in the brand ink colour with the mark on a white rounded plate in the middle.
 */
export async function qrCanvas(text: string, size = 720, opts: { margin?: number; color?: string } = {}): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, text, {
    errorCorrectionLevel: 'H',
    margin: opts.margin ?? 2,
    width: size,
    color: { dark: opts.color ?? BRAND.ink, light: '#ffffff' },
  });
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const plate = Math.round(w * 0.22);
  const x = (w - plate) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, x, plate, plate, plate * 0.22);
  ctx.fill();
  drawMark(ctx, w / 2, w / 2, plate * 0.78);
  return canvas;
}

export async function qrDataUrl(text: string, size = 720): Promise<string> {
  return (await qrCanvas(text, size)).toDataURL('image/png');
}

/** A downloadable PNG card: QR, mark, first name and the bilingual line (text drawn on canvas, not baked into illustrations). */
export async function tagPng(text: string, name: string, lines: [string, string], cues: string[] = []): Promise<Blob> {
  const W = 1000;
  const H = cues.length ? 1400 : 1300;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  // header
  drawMark(ctx, W / 2 - 92, 110, 84);
  ctx.fillStyle = BRAND.primary;
  ctx.font = '800 64px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('tabyl', W / 2 - 40, 112);
  const qr = await qrCanvas(text, 760, { margin: 1 });
  ctx.drawImage(qr, (W - 760) / 2, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#14201f';
  ctx.font = '800 66px Inter, system-ui, sans-serif';
  ctx.fillText(name, W / 2, 1020);
  ctx.fillStyle = BRAND.ink;
  ctx.font = '600 38px Inter, system-ui, sans-serif';
  ctx.fillText(lines[0], W / 2, 1110, W - 80);
  ctx.fillStyle = '#4a5a59';
  ctx.font = '500 34px Inter, system-ui, sans-serif';
  ctx.fillText(lines[1], W / 2, 1170, W - 80);
  if (cues.length) {
    // offline cues: «Сөйлемейді / Не говорит» · «Айқайламаңыз / Не кричите» · «102»
    ctx.fillStyle = BRAND.soft;
    ctx.beginPath();
    ctx.roundRect(40, 1230, W - 80, 120, 28);
    ctx.fill();
    ctx.fillStyle = BRAND.ink;
    ctx.font = '700 30px Inter, system-ui, sans-serif';
    ctx.fillText(cues.join('  ·  '), W / 2, 1290, W - 120);
  }
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
