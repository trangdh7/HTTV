import { Router, RequestHandler } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { ApiError, Query } from './database';

const name = z.string().trim().min(1).max(100);
const phone = z.string().trim().max(15);
const password = z.string().min(8).max(72).refine(p => !bcrypt.truncates(p), 'Tối đa 72 byte');
const login = z.strictObject({ email: z.email().max(190).toLowerCase(), password });
const profile = z.strictObject({ name, phone });
export const accountBodies = {
  register: login.extend({ name, phone: phone.default('') }),
  login, profile,
  refresh: z.strictObject({ refreshToken: z.string().length(64) }),
  password: z.strictObject({ currentPassword: password, newPassword: password }),
  access: z.strictObject({ role: z.enum(['admin', 'customer']), isActive: z.boolean() }),
};
export const idParam = z.string().regex(/^[1-9]\d{0,18}$/).refine(v => BigInt(v) <= 9223372036854775807n);
const fields = 'u.id, u.name, u.email, u.phone, u.role, u.is_active AS isActive';
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const unauthorized = () => new ApiError(401, 'Thông tin đăng nhập hoặc phiên không hợp lệ');

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new ApiError(503, 'Cần đặt JWT_SECRET tối thiểu 32 ký tự');
  return value;
}

export function authentication(db: Query): RequestHandler {
  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw unauthorized();
    const key = secret();
    let sid: string;
    try {
      sid = (jwt.verify(token, key, { algorithms: ['HS256'] }) as jwt.JwtPayload).sid;
      if (!sid) throw unauthorized();
    } catch { throw unauthorized(); }
    const [user] = await db(`SELECT ${fields} FROM dbo.users u JOIN dbo.user_sessions s ON u.id=s.user_id
      WHERE s.id=@sid AND u.is_active=1 AND s.revoked_at IS NULL AND s.expires_at>SYSUTCDATETIME()`, { sid });
    if (!user) throw unauthorized();
    res.locals.user = user;
    res.locals.sid = sid;
    next();
  };
}

export const admin: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role !== 'admin') throw new ApiError(403, 'Cần quyền quản trị');
  next();
};

export function accounts(db: Query) {
  const router = Router();
  const auth = authentication(db);
  const limit = rateLimit({ windowMs: 60000, limit: 20 });
  router.use(['/auth', '/users'], (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(['/auth/login', '/auth/register', '/auth/refresh'], limit);

  async function tokens(userId?: string, previous?: string, passwordHash?: string) {
    const key = secret();
    const refreshToken = randomBytes(32).toString('hex');
    const hash = digest(refreshToken);
    const [session] = previous
      ? await db(`UPDATE s SET token_hash=@hash OUTPUT inserted.id
          FROM dbo.user_sessions s JOIN dbo.users u ON u.id=s.user_id
          WHERE s.token_hash=@old AND s.revoked_at IS NULL AND s.expires_at>SYSUTCDATETIME() AND u.is_active=1`,
          { hash, old: digest(previous) })
      : await db(`INSERT dbo.user_sessions(user_id,token_hash,expires_at) OUTPUT inserted.id
          SELECT id,@hash,DATEADD(DAY,30,SYSUTCDATETIME()) FROM dbo.users
          WHERE id=@userId AND is_active=1 AND password_hash=@passwordHash`, { hash, userId, passwordHash });
    if (!session) throw unauthorized();
    return { accessToken: jwt.sign({ sid: String(session.id) }, key, { expiresIn: '15m' }), refreshToken };
  }

  router.post('/auth/register', async (req, res) => {
    const { password, ...user } = accountBodies.register.parse(req.body);
    secret();
    const passwordHash = await bcrypt.hash(password, 12);
    const [created] = await db(`INSERT dbo.users(name,email,phone,password_hash) VALUES(@name,@email,@phone,@passwordHash);
      SELECT ${fields} FROM dbo.users u WHERE id=SCOPE_IDENTITY()`, { ...user, passwordHash });
    res.status(201).json({ user: created, ...await tokens(created.id, undefined, passwordHash) });
  });
  router.post('/auth/login', async (req, res) => {
    const input = login.parse(req.body);
    const [row] = await db(`SELECT ${fields},password_hash FROM dbo.users u WHERE email=@email AND is_active=1`, { email: input.email });
    if (!row || !await bcrypt.compare(input.password, row.password_hash)) throw unauthorized();
    const { password_hash, ...user } = row;
    res.json({ user, ...await tokens(user.id, undefined, password_hash) });
  });
  router.post('/auth/refresh', async (req, res) => {
    res.json(await tokens(undefined, accountBodies.refresh.parse(req.body).refreshToken));
  });
  router.post('/auth/logout', auth, async (_req, res) => {
    await db('UPDATE dbo.user_sessions SET revoked_at=SYSUTCDATETIME() WHERE id=@sid', { sid: res.locals.sid });
    res.sendStatus(204);
  });
  router.get('/users/me', auth, (_req, res) => { res.json(res.locals.user); });
  router.put('/users/me', auth, async (req, res) => {
    const data = profile.parse(req.body);
    await db('UPDATE dbo.users SET name=@name,phone=@phone WHERE id=@id', { ...data, id: res.locals.user.id });
    res.json({ ...res.locals.user, ...data });
  });
  router.put('/users/me/password', auth, limit, async (req, res) => {
    const data = accountBodies.password.parse(req.body);
    const id = res.locals.user.id;
    const [row] = await db('SELECT password_hash FROM dbo.users WHERE id=@id', { id });
    if (!row || !await bcrypt.compare(data.currentPassword, row.password_hash)) throw unauthorized();
    await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
      UPDATE dbo.users SET password_hash=@hash WHERE id=@id AND password_hash=@old;
      IF @@ROWCOUNT=0 THROW 50001,'Concurrent update',1;
      UPDATE dbo.user_sessions SET revoked_at=SYSUTCDATETIME() WHERE user_id=@id AND revoked_at IS NULL;
      COMMIT;`, { id, old: row.password_hash, hash: await bcrypt.hash(data.newPassword, 12) });
    res.sendStatus(204);
  });
  router.get('/users', auth, admin, async (_req, res) => {
    res.json(await db(`SELECT ${fields} FROM dbo.users u ORDER BY id`));
  });
  router.patch('/users/:id', auth, admin, async (req, res) => {
    const id = idParam.parse(req.params.id);
    if (id === String(res.locals.user.id)) throw new ApiError(409, 'Không thể tự đổi quyền');
    const data = accountBodies.access.parse(req.body);
    const [user] = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
      UPDATE dbo.users SET role=@role,is_active=@isActive WHERE id=@id;
      UPDATE dbo.user_sessions SET revoked_at=SYSUTCDATETIME() WHERE user_id=@id AND revoked_at IS NULL;
      SELECT ${fields} FROM dbo.users u WHERE id=@id; COMMIT;`, { id, ...data });
    if (!user) throw new ApiError(404, 'Không tìm thấy tài khoản');
    res.json(user);
  });
  return router;
}
