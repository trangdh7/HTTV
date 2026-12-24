import type { MediaLink } from '../quick-add/media-link';

const TIMEOUT = 8000;

/** Thử mở nguồn phát ngay trên trình duyệt này. Máy chủ chặn CORS thì luồng HLS cũng tính là không kết nối được. */
export async function checkSource(link: MediaLink): Promise<boolean> {
  if (link.source === 'HLS') {
    try {
      const response = await fetch(link.url, { signal: AbortSignal.timeout(TIMEOUT) });
      return response.ok && (await response.text()).trimStart().startsWith('#EXTM3U');
    } catch {
      return false;
    }
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), TIMEOUT);
    const done = (ok: boolean) => {
      clearTimeout(timer);
      resolve(ok);
    };
    if (link.youtubeId) {
      // Video không tồn tại thì YouTube trả ảnh thay thế rộng 120px.
      const image = new Image();
      image.onload = () => done(image.naturalWidth > 120);
      image.onerror = () => done(false);
      image.src = `https://img.youtube.com/vi/${link.youtubeId}/mqdefault.jpg`;
    } else {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => done(true);
      video.onerror = () => done(false);
      video.src = link.url;
    }
  });
}
