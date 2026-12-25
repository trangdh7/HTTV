import { Router, RequestHandler } from 'express';
import { z } from 'zod';
import { admin, authentication, idParam } from './auth';
import { ApiError, Query } from './database';

export type Endpoint = {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  summary: string;
  level: 'admin' | 'user' | 'public';
  body?: z.ZodType;
  filters?: string[];
  /** Đường public nhưng vẫn nhận ra người dùng nếu có gửi token. */
  optionalAuth?: boolean;
  handle: (db: Query) => RequestHandler;
};

export function features(db: Query, endpoints: Endpoint[]) {
  const router = Router();
  const auth = authentication(db);
  for (const e of endpoints) {
    const guards = e.level === 'public' ? [] : e.level === 'admin' ? [auth, admin] : [auth];
    const optional: RequestHandler = (req, res, next) => req.headers.authorization ? auth(req, res, next) : next();
    router[e.method](e.path, ...guards, ...(e.optionalAuth ? [optional] : []), e.handle(db));
  }
  return router;
}

export const title = z.string().trim().min(1).max(200);
export const link = z.string().max(2048).regex(/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]+)$/);
export const colour = z.string().regex(/^#[\da-fA-F]{6}$/);
export const ref = z.int().positive().max(4294967295);
export const date = z.iso.date().refine(d => d >= '1900-01-01' && d <= '9998-12-31');

export function one(rows: Record<string, any>[]) {
  if (!rows.length) throw new ApiError(404, 'Không tìm thấy dữ liệu');
  return rows[0];
}

export function removeById(table: string): Endpoint['handle'] {
  return db => async (req, res) => {
    const [row] = await db(`DELETE FROM dbo.${table} WHERE id=@id; SELECT @@ROWCOUNT AS affected`,
      { id: idParam.parse(req.params.id) });
    if (!row.affected) throw new ApiError(404, 'Không tìm thấy dữ liệu');
    res.sendStatus(204);
  };
}
