export function publicPreviewUrl(url: string): string {
  return url.startsWith('/api/v1/public/files/')
    ? url.replace(/\/download(?=\?|$)/, '/preview')
    : url;
}
