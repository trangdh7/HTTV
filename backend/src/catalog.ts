import { Router, RequestHandler } from 'express';
import { z } from 'zod';
import { admin, authentication, idParam } from './auth';
import { ApiError, Query } from './database';

const visible = z.boolean().default(true);
const sortOrder = z.int32().default(0);
const color = z.string().regex(/^#[\da-fA-F]{6}$/);
const name = z.string().trim().min(1).max(100);
const media = {
  categoryId: z.int().min(1).max(4294967295),
  source: z.enum(['HLS', 'YouTube', 'MP4']),
};
const url = z.string().max(2048).regex(/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]+)$/).nullable().default(null);
export const catalogBodies = {
  categories: z.strictObject({
    code: z.string().trim().min(1).max(60), name: name.nullable().default(null),
    nameKey: name.nullable().default(null), kind: z.enum(['video', 'channel', 'both']),
    icon: name.max(30).default('layers'), color: color.default('#70dfba'), visible, sortOrder,
  }).refine(c => c.name || c.nameKey, 'Cần name hoặc nameKey'),
  channels: z.strictObject({
    name, ...media, color: color.default('#d01028'), logoUrl: url, streamUrl: url, visible, sortOrder,
  }),
  videos: z.strictObject({
    title: z.string().trim().min(1).max(200), ...media, description: z.string().max(20000).nullable().default(null),
    mediaUrl: url, imageUrl: url, color: color.default('#3a3d46'),
    status: z.enum(['draft', 'scheduled', 'published', 'live']).default('draft'),
    scheduledAt: z.iso.datetime({ offset: true }).nullable().default(null),
    durationSeconds: z.int().min(0).max(4294967295).nullable().default(null),
    showOnHome: z.boolean().default(false),
  }).refine(v => v.status !== 'scheduled' || v.scheduledAt, 'Cần scheduledAt khi hẹn giờ'),
};
export type Resource = keyof typeof catalogBodies;
const resources = Object.keys(catalogBodies) as Resource[];
const rules = {
  categories: { public: 'is_visible=1', order: 'sort_order,id', extra: '' },
  channels: { public: 'is_visible=1', order: 'sort_order,id', extra: ',health,checked_at AS checkedAt' },
  videos: { public: "status IN ('published','live')", order: 'updated_at DESC,id DESC', extra: ',updated_at AS updatedAt' },
};

const requiredAccess: Record<string,string> = {
  'admin.sports':'sports','admin.football':'sports','admin.racing':'sports','admin.martial':'sports','admin.golf':'sports',
  'admin.movies':'movies','content.movies':'movies','content.series':'movies','content.documentary':'movies',
  'content.kids':'kids','admin.kids':'kids','content.hbo':'hbo',
};

export function catalog(db: Query) {
  const router = Router();
  const auth = authentication(db);
  const checkAll: RequestHandler = (req, res, next) => {
    const all = req.query.all === 'true';
    if (!all && !req.headers.authorization) return next();
    return auth(req, res, err => err || !all ? next(err) : admin(req, res, next));
  };
  for (const table of resources) {
    const spec = rules[table];
    const schema = catalogBodies[table];
    // Chỉ lấy tên cột từ schema cố định, mọi giá trị đi qua tham số SQL.
    const keys = Object.keys(schema.shape);
    const col = (key: string) => key === 'visible' ? 'is_visible' : key.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
    const select = `SELECT id,${keys.map(k => `[${col(k)}] AS [${k}]`).join(',')}${spec.extra} FROM dbo.${table}`;
    const path = '/' + table;
    const missing = () => new ApiError(404, 'Không tìm thấy dữ liệu');

    router.get([path, path + '/:id'], checkAll, async (req, res) => {
      const params: Record<string, unknown> = {};
      const where = ['1=1'];
      const full = req.query.all === 'true';
      if (!full) {
        where.push(spec.public);
        if (table !== 'categories') where.push('category_id IN (SELECT id FROM dbo.categories WHERE is_visible=1)');
      }
      if (req.params.id) {
        params.id = idParam.parse(req.params.id);
        where.push('id=@id');
      }
      if (req.query.categoryId !== undefined && table !== 'categories') {
        params.category = idParam.parse(req.query.categoryId);
        where.push('category_id=@category');
      }
      if (req.query.q !== undefined) {
        params.q = z.string().trim().max(200).parse(req.query.q);
        where.push(`CHARINDEX(@q,${table === 'videos' ? 'title' : 'name'})>0`);
      }
      const rows = await db(`${select} WHERE ${where.join(' AND ')} ORDER BY ${spec.order}`, params);
      if (!full && table !== 'categories' && rows.length) {
        const [permissions] = await db(`DECLARE @current TABLE(plan_id nvarchar(30),access_json nvarchar(200));
          INSERT @current SELECT p.id,p.access_json FROM dbo.subscriptions s JOIN dbo.plans p ON p.id=s.plan_id
            WHERE s.user_id=@uid AND s.status='active' AND s.starts_at<=SYSUTCDATETIME() AND s.expires_at>SYSUTCDATETIME();
          SELECT (SELECT id,code FROM dbo.categories WHERE is_visible=1 FOR JSON PATH) AS categories,
            (SELECT a.value AS [name] FROM @current p CROSS APPLY OPENJSON(p.access_json) a FOR JSON PATH) AS allowed,
            (SELECT DISTINCT channel_id AS id FROM dbo.plan_channels
             WHERE channel_id NOT IN (SELECT channel_id FROM dbo.plan_channels WHERE plan_id IN (SELECT plan_id FROM @current))
             FOR JSON PATH) AS locked`,{uid:res.locals.user?.id ?? null});
        const access = new Set<string>(JSON.parse(permissions.allowed ?? '[]').map((a:{name:string})=>a.name));
        const groups = new Map<number,string>(JSON.parse(permissions.categories ?? '[]').map((p:{id:number;code:string})=>[p.id,p.code]));
        const locked = new Set<number>(JSON.parse(permissions.locked ?? '[]').map((p:{id:number})=>p.id));
        for (const row of rows) {
          const category = groups.get(Number(row.categoryId));
          const group = category && requiredAccess[category];
          if (!category || (group && !access.has(group)) || (table==='channels' && locked.has(Number(row.id)))) {
            row[table==='videos' ? 'mediaUrl' : 'streamUrl'] = null;
            row.requiredAccess = group;
          }
        }
        res.set('Cache-Control','private, no-store');
      }
      if (params.id && !rows.length) throw missing();
      res.json(params.id ? rows[0] : rows);
    });

    const save: RequestHandler = async (req, res) => {
      const data = schema.parse(req.body);
      const id = req.params.id && idParam.parse(req.params.id);
      const params: Record<string, unknown> = { ...data };
      if ('scheduledAt' in data) params.scheduledAt = data.status === 'scheduled' ? new Date(data.scheduledAt!) : null;
      if (id) params.id = id;
      const categoryCheck = table === 'categories'
        ? `DECLARE @currentKind NVARCHAR(20);
           SELECT @currentKind=kind FROM dbo.categories WITH (XLOCK,HOLDLOCK) WHERE id=@id;
           IF @currentKind<>@kind AND (
             EXISTS (SELECT 1 FROM dbo.channels WHERE category_id=@id AND @kind='video')
             OR EXISTS (SELECT 1 FROM dbo.videos WHERE category_id=@id AND @kind='channel'))
             THROW 50002,'Category in use',1;`
        : `IF NOT EXISTS (SELECT 1 FROM dbo.categories WITH (HOLDLOCK) WHERE id=@categoryId AND kind IN ('both','${table === 'videos' ? 'video' : 'channel'}'))
             THROW 50002,'Invalid category',1;`;
      const statement = id
        ? `UPDATE dbo.${table} SET ${keys.map(k => `[${col(k)}]=@${k}`).join(',')} WHERE id=@id`
        : `INSERT dbo.${table} (${keys.map(col).join(',')}) VALUES (${keys.map(k => '@' + k).join(',')})`;
      const [row] = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
        ${table === 'categories' && !id ? '' : categoryCheck}
        ${statement};
        ${select} WHERE id=${id ? '@id' : 'SCOPE_IDENTITY()'};
        COMMIT;`, params);
      if (!row) throw missing();
      res.status(id ? 200 : 201).json(row);
    };
    router.post(path, auth, admin, save);
    router.put(path + '/:id', auth, admin, save);
    router.delete(path + '/:id', auth, admin, async (req, res) => {
      const [result] = await db(`DELETE FROM dbo.${table} WHERE id=@id; SELECT @@ROWCOUNT AS affected`,
        { id: idParam.parse(req.params.id) });
      if (!result.affected) throw missing();
      res.sendStatus(204);
    });
  }
  return router;
}
