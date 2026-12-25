// Muốn dùng ảnh thật: chép vào public/ rồi điền đường dẫn vào `image`.
export interface Tile {
  title: string;
  sub?: string;
  url?: string;
  /** Ô của một kênh: bấm vào thì xem theo lịch phát sóng. */
  channelId?: number;
  color: string;
  image?: string;
}

export function background(tile: Tile) {
  return tile.image
    ? `url("${tile.image}") center / cover`
    : `radial-gradient(circle at 50% 30%, ${tile.color}, #0b0b0b 130%)`;
}
