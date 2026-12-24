export interface MediaLink {
  url: string;
  source: 'HLS' | 'YouTube' | 'MP4';
  youtubeId?: string;
}

/** Nhận dạng liên kết YouTube, luồng HLS (.m3u8) hoặc file MP4/WebM. Không nhận ra thì trả null. */
export function parseMediaLink(text: string): MediaLink | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.replace(/^(www|m)\./, '');
  if (host === 'youtube.com' || host === 'youtu.be') {
    const id =
      host === 'youtu.be'
        ? url.pathname.slice(1)
        : url.pathname === '/watch'
          ? url.searchParams.get('v')
          : /^\/(?:live|shorts|embed)\/([^/]+)/.exec(url.pathname)?.[1];
    return id && /^[\w-]{11}$/.test(id) ? { url: url.href, source: 'YouTube', youtubeId: id } : null;
  }
  if (/\.m3u8$/i.test(url.pathname)) return { url: url.href, source: 'HLS' };
  if (/\.(mp4|webm)$/i.test(url.pathname)) return { url: url.href, source: 'MP4' };
  return null;
}
