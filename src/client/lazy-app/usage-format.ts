import { sniffMimeType } from './util';
import type { EncoderType } from './feature-meta';

const mimeNames: Record<string, string> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/jxl': 'jxl',
  'image/qoi': 'qoi',
  'image/heic': 'heic',
  'image/vnd.adobe.photoshop': 'psd',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

const encoderNames: Record<string, string> = {
  mozJPEG: 'jpeg',
  oxiPNG: 'png',
  tiff: 'tiff',
};

/**
 * Short name of a file's format for the usage statistics: from its content
 * where it is recognised, else from the type or extension. Unknown formats
 * are the interesting ones there.
 */
export async function inputFormat(file: File): Promise<string> {
  const sniffed = await sniffMimeType(file).catch(() => '');
  const known = mimeNames[sniffed] || mimeNames[file.type.split(';')[0]];
  if (known) return known;
  const extension = /\.([a-z0-9]{1,8})$/i.exec(file.name);
  return extension ? extension[1].toLowerCase() : 'other';
}

export function outputFormat(type: EncoderType): string {
  return encoderNames[type] || 'other';
}
