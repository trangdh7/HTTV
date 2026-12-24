import type { messages } from './vi';

/** Tiếng Việt là ngôn ngữ gốc: ngôn ngữ khác thiếu khoá thì build báo lỗi. */
export type Messages = typeof messages;

export type Key = { [N in keyof Messages]: `${N}.${keyof Messages[N] & string}` }[keyof Messages];
