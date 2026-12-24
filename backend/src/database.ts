import 'dotenv/config';
import type { ConnectionPool, Request } from 'mssql';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { MulterError } from 'multer';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function connect(database = process.env.DB_NAME) {
  const env = process.env;
  if (!database || !env.DB_SERVER) throw new ApiError(503, 'Chưa cấu hình SQL Server');
  const windows = env.DB_WINDOWS_AUTH === 'true';
  const sql: typeof import('mssql') = windows ? require('mssql/msnodesqlv8') : require('mssql');
  const trust = env.DB_TRUST_CERT === 'true';
  const server = env.DB_SERVER;
  const pool = new sql.ConnectionPool({
    server, database, connectionTimeout: 5000,
    user: env.DB_USER, password: env.DB_PASSWORD,
    ...(env.DB_PORT && { port: Number(env.DB_PORT) }),
    options: { encrypt: true, trustServerCertificate: trust, useUTC: true },
    ...(windows && {
      connectionString: `Driver={ODBC Driver 18 for SQL Server};Server=${server};Database=${database};Trusted_Connection=Yes;Encrypt=Yes;TrustServerCertificate=${trust ? 'Yes' : 'No'};`,
    }),
  });
  pool.on('error', err => console.error('SQL Server:', err.code));
  return pool.connect();
}

let pending: Promise<ConnectionPool> | undefined;
export async function execute(request: Request, sql: string, params: Record<string, unknown> = {}) {
  for (const [key, value] of Object.entries(params)) request.input(key, value);
  return (await request.query(sql)).recordset ?? [];
}

export type Query = (sql: string, params?: Record<string, unknown>) => Promise<Record<string, any>[]>;
export const query: Query = async (sql, params) => {
  let pool: ConnectionPool;
  try {
    pending ??= connect().catch(err => { pending = undefined; throw err; });
    pool = await pending;
  } catch {
    throw new ApiError(503, 'Không thể kết nối SQL Server. Kiểm tra cấu hình .env');
  }
  return execute(pool.request(), sql, params);
};

export const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) return void res.status(err.status).json({ message: err.message });
  if (err instanceof ZodError) return void res.status(400).json({ errors: err.issues });
  if (err instanceof MulterError) return void res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: err.message });
  if ([2601, 2627, 547, 50001, 50002].includes(err.number)) return void res.status(409).json({ message: 'Dữ liệu trùng hoặc có liên kết không hợp lệ' });
  if (err.status === 400 || err.status === 413) return void res.status(err.status).json({ message: 'Nội dung yêu cầu không hợp lệ' });
  console.error(err.code, err.number);
  res.status(500).json({ message: 'Lỗi máy chủ' });
};
