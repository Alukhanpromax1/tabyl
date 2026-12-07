/** Downscale a photo to max `max` px JPEG so it stays small (temporary photo only). */
export async function compressImage(file: Blob, max = 900, quality = 0.72): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', quality));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Demo stand-in for the temporary photo: the same flat illustration as ChildAvatar
 * (no face, no words), drawn on a canvas so it flows through the real upload/delete path.
 */
export async function demoPhotoBlob(size = 480): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const s = size / 80;
  g.fillStyle = '#e3f1f0';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#0b3f3f';
  g.beginPath();
  g.arc(40 * s, 30 * s, 13 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0e6e6e';
  g.beginPath();
  g.moveTo(15 * s, 80 * s);
  g.bezierCurveTo(17 * s, 60 * s, 27 * s, 50 * s, 40 * s, 50 * s);
  g.bezierCurveTo(53 * s, 50 * s, 63 * s, 60 * s, 65 * s, 80 * s);
  g.closePath();
  g.fill();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/jpeg', 0.8));
}
