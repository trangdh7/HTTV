import { ShowInput } from './types';

export function parseShow(body: unknown): { value: ShowInput } | { errors: string[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const value: ShowInput = {
    title: text(b['title']),
    genre: text(b['genre']),
    description: text(b['description']),
    year: Number(b['year']),
    rating: Number(b['rating']),
  };
  const errors: string[] = [];
  if (!value.title) errors.push('title là bắt buộc');
  if (!value.genre) errors.push('genre là bắt buộc');
  if (!Number.isInteger(value.year) || value.year < 1900 || value.year > 2100)
    errors.push('year phải là số nguyên từ 1900 đến 2100');
  if (!Number.isFinite(value.rating) || value.rating < 0 || value.rating > 10)
    errors.push('rating phải từ 0 đến 10');
  return errors.length ? { errors } : { value };
}
