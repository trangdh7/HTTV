import type { Messages } from './types';

/** Tên trang, lấy từ route.json. */
export type Page = keyof Messages['route'];
