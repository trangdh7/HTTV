import { z } from 'zod';
import { idParam } from './auth';
import { ApiError } from './database';
import { viewerAccess } from './access';
import { Endpoint, colour, date, link, one, ref, removeById, title } from './features';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const event = z.strictObject({
  channelId: ref, title, date, start: time, end: time,
  note: z.string().max(255).default(''), color: colour.default('#1d4e7a'),
  image: link.nullable().default(null), videoId: ref.nullable().default(null),
  url: link.nullable().default(null),
  status: z.enum(['draft','published','postponed','cancelled']).default('published'),
});

const select = `SELECT e.id, e.channel_id AS channelId, e.title, e.note, e.color, e.image_url AS image,
  e.video_id AS videoId, e.stream_url AS url, v.media_url AS videoUrl, c.category_id AS categoryId, e.status, e.starts_at AS startsAt, e.ends_at AS endsAt,
  CONVERT(char(10),DATEADD(hour,7,e.starts_at),23) AS [date],
  CONVERT(char(5),DATEADD(hour,7,e.starts_at),108) AS [start],
  CONVERT(char(5),DATEADD(hour,7,e.ends_at),108) AS [end],
  CASE WHEN e.starts_at>SYSUTCDATETIME() THEN 'upcoming'
       WHEN e.ends_at<=SYSUTCDATETIME() THEN 'ended' ELSE 'live' END AS phase
  FROM dbo.schedule_events e JOIN dbo.channels c ON c.id=e.channel_id
  JOIN dbo.categories g ON g.id=c.category_id
  LEFT JOIN dbo.videos v ON v.id=e.video_id`;

/** playUrl là link thực sự được phát: link riêng của lịch, hoặc file của video trong thư viện. */
function shape({ videoUrl, categoryId, ...row }: Record<string, any>) {
  return { ...row, playUrl: row.url ?? videoUrl ?? null };
}

const read: Endpoint['handle'] = db => async (req, res) => {
  const staff = res.locals.user?.role === 'admin';
  // Bản nháp, hoãn, huỷ chỉ có ở /admin/schedule.
  const where = [req.path.startsWith('/admin/') ? '1=1' : "e.status='published' AND c.is_visible=1 AND g.is_visible=1"];
  const params: Record<string, unknown> = {};
  if (req.params.id) {
    where.push('e.id=@id');
    params.id = idParam.parse(req.params.id);
  }
  if (req.query.date !== undefined) {
    const midnight = new Date(date.parse(req.query.date) + 'T00:00:00+07:00');
    params.midnight = midnight;
    where.push('e.ends_at>@midnight AND e.starts_at<DATEADD(day,1,@midnight)');
  }
  if (req.query.channelId !== undefined) {
    params.channel = idParam.parse(req.query.channelId);
    where.push('e.channel_id=@channel');
  }
  if (req.query.q !== undefined) {
    params.q = z.string().max(200).parse(req.query.q);
    where.push('CHARINDEX(@q,e.title)>0');
  }
  const rows = await db(`${select} WHERE ${where.join(' AND ')} ORDER BY e.starts_at,e.id`, params);
  if (!staff && rows.some(r => r.url || r.videoUrl)) {
    const check = await viewerAccess(db, res.locals.user?.id);
    for (const row of rows) {
      if (check(row.categoryId, null, row.channelId).locked) row.url = row.videoUrl = null;
    }
    res.set('Cache-Control', 'private, no-store');
  }
  const result = rows.map(shape);
  res.json(params.id ? one(result) : result);
};

const save: Endpoint['handle'] = db => async (req, res) => {
  const id = req.params.id ? idParam.parse(req.params.id) : null;
  const { date, start, end, ...data } = event.parse(req.body);
  const starts = new Date(date + 'T' + start + ':00+07:00');
  const ends = new Date(date + 'T' + end + ':00+07:00');
  if (end <= start) ends.setUTCDate(ends.getUTCDate() + 1);
  const write = id
    ? `UPDATE dbo.schedule_events SET channel_id=@channelId,title=@title,note=@note,starts_at=@starts,
        ends_at=@ends,color=@color,image_url=@image,video_id=@videoId,stream_url=@url,status=@status WHERE id=@id;`
    : `INSERT dbo.schedule_events(channel_id,title,note,starts_at,ends_at,color,image_url,video_id,stream_url,status)
        VALUES(@channelId,@title,@note,@starts,@ends,@color,@image,@videoId,@url,@status);`;
  const [row] = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
    IF @status IN ('published','draft') AND EXISTS (
      SELECT 1 FROM dbo.schedule_events WITH (UPDLOCK,HOLDLOCK)
      WHERE channel_id=@channelId AND (@id IS NULL OR id<>@id)
      AND status IN ('published','draft') AND starts_at<@ends AND ends_at>@starts)
      SELECT 1 AS overlap;
    ELSE BEGIN
      ${write}
      ${select} WHERE e.id=${id ? '@id' : 'SCOPE_IDENTITY()'};
    END;
    COMMIT;`, { ...data, url: data.videoId ? null : data.url, starts, ends, id });
  if (row?.overlap) throw new ApiError(409, 'Kênh đã có chương trình trong khung giờ này');
  if (!row) throw new ApiError(404, 'Không tìm thấy chương trình');
  res.status(id ? 200 : 201).json(shape(row));
};

export const schedule: Endpoint[] = [
  { method:'get', path:'/schedule', level:'public', summary:'Lịch phát sóng theo ngày Việt Nam', filters:['date','channelId','q'], optionalAuth:true, handle:read },
  { method:'get', path:'/schedule/:id', level:'public', optionalAuth:true, summary:'Chi tiết lịch phát', handle:read },
  { method:'get', path:'/admin/schedule', level:'admin', summary:'Lịch gồm bản nháp, hoãn, hủy', filters:['date','channelId','q'], handle:read },
  { method:'post', path:'/schedule', level:'admin', summary:'Tạo lịch phát', body:event, handle:save },
  { method:'put', path:'/schedule/:id', level:'admin', summary:'Sửa lịch phát', body:event, handle:save },
  { method:'delete', path:'/schedule/:id', level:'admin', summary:'Xóa lịch phát', handle:removeById('schedule_events') },
];
