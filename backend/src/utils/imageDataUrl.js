import AppError from './AppError.js';

const IMAGE_DATA_URL_RE = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/i;

/**
 * Validates and normalizes an uploaded base64 image data URL.
 * Strictly permits raster images (PNG, JPEG, WebP) up to `maxBytes`.
 */
export function validateImageDataUrl(value, { maxBytes = 1_500_000, fieldLabel = 'Image' } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;

  if (typeof value !== 'string') {
    throw new AppError(`${fieldLabel} must be a valid image data URL.`, 400);
  }

  const trimmed = value.trim();
  if (!trimmed) return null;

  const match = trimmed.match(IMAGE_DATA_URL_RE);
  if (!match) {
    throw new AppError(`${fieldLabel} must be a PNG, JPEG, or WebP image.`, 400);
  }

  const base64Body = match[2];
  const estimatedBytes = Buffer.byteLength(base64Body, 'base64');
  if (estimatedBytes <= 0 || estimatedBytes > maxBytes) {
    const maxMb = (maxBytes / 1_000_000).toFixed(1);
    throw new AppError(`${fieldLabel} exceeds maximum allowed size (${maxMb} MB).`, 400);
  }

  return trimmed;
}
