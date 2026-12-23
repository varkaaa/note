import { supabase, cloudEnabled } from './supabase';

import { getLocal } from './local';

const urlCache = new Map<string, string>();

const MAX_SIGNED_URL_SECONDS = 604800; // 7 days, Supabase maximum

export async function getPhotoUrl(storagePath: string): Promise<string> {
  const cached = urlCache.get(storagePath);
  if (cached) return cached;
  if (!cloudEnabled) { const blob = await getLocal('photos',storagePath); if (!blob) return ''; const url = URL.createObjectURL(blob); urlCache.set(storagePath,url); return url; }
  const { data, error } = await supabase.storage
    .from('note-photos')
    .createSignedUrl(storagePath, MAX_SIGNED_URL_SECONDS);
  if (error || !data) return '';
  urlCache.set(storagePath, data.signedUrl);
  return data.signedUrl;
}

export function invalidatePhotoUrl(storagePath: string) {
  const url = urlCache.get(storagePath); if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
  urlCache.delete(storagePath);
}

/** Convert supported phone images to an efficient JPEG before storage. */
export async function compressImage(file: File): Promise<Blob> {
  if (file.type === 'image/gif') return file;
  let bitmap: ImageBitmap | undefined;
  let objectUrl: string | undefined;
  try {
    let source: CanvasImageSource;
    let width: number, height: number;
    try {
      bitmap = await createImageBitmap(file);
      source = bitmap; width = bitmap.width; height = bitmap.height;
    } catch {
      objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      source = image; width = image.naturalWidth; height = image.naturalHeight;
    }
    const scale = Math.min(1, 1600 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve,'image/jpeg',0.85));
    // Convert HEIC/HEIF if the browser can decode it, even if JPEG is larger.
    return blob && (blob.size < file.size || /heic|heif/i.test(file.type+' '+file.name)) ? blob : file;
  } catch { return file; }
  finally { bitmap?.close(); if (objectUrl) URL.revokeObjectURL(objectUrl); }
}
