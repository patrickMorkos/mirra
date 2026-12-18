// Photo intake: validation, decoding (EXIF orientation applied by the browser),
// and memory-conscious resizing into a canvas. Nothing is stored or uploaded.

export const MAX_BYTES = 15 * 1024 * 1024;
export const MAX_SIDE = 1600;
export const MIN_SIDE = 240;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const HEIC = ['image/heic', 'image/heif'];

export class PhotoError extends Error {}

export interface Photo { canvas: HTMLCanvasElement; width: number; height: number; source: 'upload' | 'camera' | 'sample'; name: string }

async function decode(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { /* fall back */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function photoFromFile(file: File, source: Photo['source'] = 'upload'): Promise<Photo> {
  const type = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();
  const isHeic = HEIC.includes(type) || /\.(heic|heif)$/.test(name);
  if (!OK_TYPES.includes(type) && !isHeic) {
    throw new PhotoError('Please choose a JPEG, PNG or WebP photo.');
  }
  if (file.size > MAX_BYTES) throw new PhotoError(`That photo is ${(file.size / 1048576).toFixed(1)} MB. Please use one under 15 MB.`);
  let img: ImageBitmap | HTMLImageElement;
  try {
    img = await decode(file);
  } catch {
    if (isHeic) throw new PhotoError('This browser can’t read HEIC photos. On iPhone, choose the photo through the photo picker (it converts to JPEG), or set Settings › Camera › Formats › Most Compatible.');
    throw new PhotoError('That file couldn’t be read as an image. It may be damaged or in an unsupported format.');
  }
  return toPhoto(img, source, file.name);
}

export function toPhoto(img: CanvasImageSource, source: Photo['source'], name: string, mirror = false): Photo {
  const a = img as any;
  const w0: number = a.videoWidth || a.naturalWidth || a.width, h0: number = a.videoHeight || a.naturalHeight || a.height;
  if (!w0 || !h0) throw new PhotoError('The image has no size.');
  if (Math.min(w0, h0) < MIN_SIDE) throw new PhotoError(`That photo is very small (${w0}×${h0}). Please use one at least ${MIN_SIDE} pixels on each side.`);
  const k = Math.min(1, MAX_SIDE / Math.max(w0, h0));
  const w = Math.round(w0 * k), h = Math.round(h0 * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new PhotoError('Your device ran out of memory for this image. Try a smaller photo.');
  if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  if ('close' in img && typeof (img as ImageBitmap).close === 'function') (img as ImageBitmap).close();
  return { canvas: c, width: w, height: h, source, name };
}

export async function samplePhoto(id: 'a' | 'b'): Promise<Photo> {
  const img = new Image();
  img.src = `./samples/sample-${id}.webp`;
  await img.decode();
  return toPhoto(img, 'sample', `Synthetic sample ${id.toUpperCase()}`);
}

/** Zero out a canvas so its pixel memory is released promptly. */
export function wipe(c?: HTMLCanvasElement | null) { if (c) { c.width = 0; c.height = 0; } }
