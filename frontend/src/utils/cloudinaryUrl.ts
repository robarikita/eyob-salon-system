/**
 * Inserts Cloudinary f_auto,q_auto,w_<width>,c_limit transformations
 * into res.cloudinary.com image URLs. Non-Cloudinary URLs are returned unchanged.
 */
export function optimizeCloudinaryUrl(url?: string | null, width = 800): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  if (url.includes('/upload/f_auto')) {
    return url;
  }
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`);
}

